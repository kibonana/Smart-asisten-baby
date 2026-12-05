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
      <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-3.5 sm:px-6 py-5 sm:py-10 space-y-6">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 animate-pastel-enter">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[46px] sm:min-h-[48px] px-4 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(148,163,184,0.16)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B]">
              Biodata Konsumen
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {store.name} · {totalItems} produk siap dipesan
            </p>
          </div>
        </div>

        <section className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_48px_rgba(148,163,184,0.18)] animate-pastel-enter stagger-1">
          <div className="mb-6">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              Isi Data Pemesan Sebelum Order
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              Masukkan nama dan nomor WhatsApp Anda agar pegawai toko dapat memberi info saat barang
              selesai disiapkan.
            </p>
          </div>

          <form onSubmit={handleBiodataSubmit} className="space-y-4">
            {biodataError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {biodataError}
              </div>
            )}

            <div>
              <label
                htmlFor="biodata-nama"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                Nama Konsumen
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-nama"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Ibu Rina"
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] text-sm sm:text-base bg-[#F8FAFC]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-whatsapp"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                Nomor WhatsApp
              </label>
              <div className="relative">
                <MessageCircle className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] font-mono text-sm sm:text-base bg-[#F8FAFC]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-catatan"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                Catatan untuk Pegawai Toko (Opsional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-[#0284C7] absolute left-4 top-3.5 pointer-events-none" />
                <textarea
                  id="biodata-catatan"
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Contoh: Bungkus kado / ambil di kasir depan"
                  maxLength={300}
                  className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] text-sm bg-[#F8FAFC]"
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
                  className={`w-full min-h-[52px] pl-4 pr-10 py-3 rounded-2xl border text-left flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 transition-all ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-[#FFFBEB] border-[#FCD34D] cursor-pointer'
                        : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    {priorityLocked && <Lock className="w-4 h-4 text-slate-400 shrink-0" />}
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          priorityLocked ? 'text-slate-500' : 'text-[#1E293B]'
                        }`}
                      >
                        Orderan Prioritas {priorityLocked ? '(Terkunci)' : ''}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {priorityLocked
                          ? 'Terkunci pada mode Trial Account'
                          : 'Biaya tambahan persiapan lebih cepat · tercatat pada pesanan toko'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[#0369A1] tabular-nums shrink-0">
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
                  className="px-3.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[54px] px-6 py-3.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_24px_rgba(56,189,248,0.22)] btn-pastel-spring"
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
    <main className="max-w-4xl 2xl:max-w-[1200px] mx-auto px-3.5 sm:px-6 py-5 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pastel-enter">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[46px] sm:min-h-[48px] px-4 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(148,163,184,0.16)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B]">
              Rincian Total Belanja
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {store.name} · No. Order <span className="font-mono">{orderNumber}</span>
            </p>
          </div>
        </div>
      </div>

      {submitError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {submitError}
        </div>
      )}

      {/* Purchase Cost Breakdown Card with Customer Info */}
      <section className="relative bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_18px_48px_rgba(148,163,184,0.18)] animate-pastel-enter stagger-1">
        <TrialInfoBadge
          enabled={priorityLocked}
          featureKey="checkout_summary"
          positionClass="top-3 right-3"
        />
        <div className="px-5 sm:px-6 py-4 pr-12 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200 text-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0284C7]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold">
              Rincian Pesanan Konsumen
            </h2>
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#0369A1] tabular-nums">
            {totalItems} barang dipilih
          </span>
        </div>

        {/* Customer Biodata Summary */}
        <div className="px-5 sm:px-6 py-4 bg-[#F0F9FF] border-b border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-8">
            <div>
              <p className="text-xs text-[#475569]">Nama Pemesan</p>
              <p className="text-sm sm:text-base font-bold text-[#1E293B]">
                {customerInfo.customerName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569]">Nomor WhatsApp</p>
              <p className="font-mono text-sm sm:text-base font-bold text-[#0369A1]">
                {customerInfo.whatsappNumber}
              </p>
            </div>
            {customerInfo.note && (
              <div className="sm:col-span-2">
                <p className="text-xs text-[#475569]">Catatan Tambahan</p>
                <p className="text-xs sm:text-sm text-[#475569]">{customerInfo.note}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingBiodata(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0 btn-pastel-spring"
          >
            <Pencil className="w-3.5 h-3.5" />
            Ubah Data
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <ShoppingBag className="w-12 h-12 text-sky-200 mx-auto" />
            <div>
              <p className="font-display text-lg font-bold text-[#1E293B]">
                Belum ada produk dalam daftar belanja
              </p>
              <p className="text-sm text-[#475569] mt-1">
                Sentuh tombol Tambahan Belanja di bawah untuk memilih perlengkapan bayi dari katalog.
              </p>
            </div>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-sky-100">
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
                        fit="contain"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-sky-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#475569] truncate">
                          {product.brand}
                          {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
                        </p>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#1E293B] leading-snug">
                          {product.name}
                        </h3>
                        {product.variant && (
                          <p className="text-xs text-[#475569]">Varian: {product.variant}</p>
                        )}
                        <p className="font-mono text-sm font-semibold text-[#0369A1] tabular-nums mt-1">
                          {formatRupiah(product.storePrice)} / satuan
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 sm:gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-sky-100">
                      <div className="inline-flex items-center rounded-full border border-sky-200 bg-[#F8FAFC] shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`Kurangi jumlah ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 rounded-l-full cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-9 sm:w-10 text-center font-mono text-sm font-bold text-[#1E293B] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= maxQty}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          aria-label={`Tambah jumlah ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 disabled:opacity-40 rounded-r-full cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-right min-w-0 sm:min-w-[110px]">
                        <p className="text-[11px] text-[#475569]">Subtotal</p>
                        <p className="font-mono text-sm sm:text-base font-bold text-[#1E293B] tabular-nums">
                          {formatRupiah(lineSubtotal)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Hapus ${product.name}`}
                        className="w-10 h-10 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Additional Fee Row: Orderan Prioritas (+Rp 10.000) */}
            <div className="px-5 sm:px-6 py-4 bg-white border-t border-sky-100 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#1E293B]">
                    Biaya Tambahan: Orderan Prioritas {priorityLocked ? '(Terkunci)' : ''}
                  </p>
                  <p className="text-xs text-[#475569]">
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
                  className={`min-h-[44px] px-4 py-2 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 btn-pastel-spring ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#78350F] cursor-pointer'
                        : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-sky-50 cursor-pointer'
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
                  className="px-3.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-5 bg-[#F0F9FF] border-t border-sky-200 space-y-3">
              <div className="flex items-center justify-between text-sm text-[#475569]">
                <span>Subtotal Produk ({totalItems} barang)</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(itemsSubtotal)}
                </span>
              </div>

              {priorityFee > 0 && (
                <div className="flex items-center justify-between text-sm text-[#0369A1]">
                  <span className="font-semibold">Biaya Orderan Prioritas</span>
                  <span className="font-mono font-bold tabular-nums">
                    + {formatRupiah(priorityFee)}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#1E293B]">Total Belanja</p>
                  <p className="text-xs text-[#475569]">
                    {isPriorityOrder
                      ? `Pesanan akan langsung dikirim ke Orderan Prioritas pegawai ${store.name}`
                      : `Pesanan akan langsung dikirim ke daftar Orderan Masuk pegawai ${store.name}`}
                  </p>
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0369A1] tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Side-by-side Action Row: Stacked on narrow phones, side-by-side on sm+ */}
      <section aria-label="Menu Aksi Belanja" className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onAddMoreProducts}
          className="min-h-[52px] sm:min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_24px_rgba(148,163,184,0.16)] btn-pastel-spring"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Tambahan Belanja</span>
        </button>

        <button
          type="button"
          disabled={cartItems.length === 0 || submitting}
          onClick={handleSubmitOrder}
          className="min-h-[52px] sm:min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_10px_26px_rgba(251,191,36,0.25)] btn-pastel-spring"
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
