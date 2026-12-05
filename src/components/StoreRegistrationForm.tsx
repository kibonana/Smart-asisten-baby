import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Film,
  ImagePlus,
  Percent,
  Receipt,
  Sparkles,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  applyDiscountToAmount,
  buildAdPlanOptions,
  buildSubscriptionPlanOptions,
  DEFAULT_PRICING_CONFIG,
  formatRupiah,
} from '../constants/categories';
import type {
  AdOwnerType,
  DiscountType,
  PricingConfigRecord,
  SubscriptionPlanId,
} from '../types';

export interface UnifiedStoreRegistrationPayload {
  storeName: string;
  staffUserId: string;
  staffPassword: string;
  ownerUserId: string;
  ownerPassword: string;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionBasePrice: number;
  subscriptionPrice: number;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adBasePrice: number;
  adPrice: number;
  discountType: DiscountType;
  discountValue: number;
  finalTotalPrice: number;
  paymentNote: string;
  paymentProofUrl: string;
}

interface StoreRegistrationFormProps {
  mode: 'developer' | 'sales';
  pricingConfig?: PricingConfigRecord | null;
  submitting?: boolean;
  onCancel?: () => void;
  onSubmit: (payload: UnifiedStoreRegistrationPayload) => Promise<void> | void;
}

async function compressProofImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar bukti pembayaran.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar bukti pembayaran tidak valid.'));
      img.onload = () => {
        const attempts = [
          { maxDim: 900, quality: 0.72 },
          { maxDim: 680, quality: 0.6 },
          { maxDim: 480, quality: 0.48 },
        ];
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', attempt.quality);
          if (compressed.length <= 210_000) {
            resolve(compressed);
            return;
          }
        }
        reject(new Error('Ukuran gambar terlalu besar setelah kompresi. Pilih foto yang lebih ringan.'));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const StoreRegistrationForm: React.FC<StoreRegistrationFormProps> = ({
  mode,
  pricingConfig,
  submitting = false,
  onCancel,
  onSubmit,
}) => {
  const effectivePricing = pricingConfig || DEFAULT_PRICING_CONFIG;

  const storePlanOptions = useMemo(
    () => buildSubscriptionPlanOptions(effectivePricing),
    [effectivePricing]
  );
  const adPlanOptions = useMemo(
    () => buildAdPlanOptions(effectivePricing),
    [effectivePricing]
  );

  const [storeName, setStoreName] = useState('');
  const [staffUserId, setStaffUserId] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [ownerUserId, setOwnerUserId] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlanId>('3_months');
  const [adMode, setAdMode] = useState<AdOwnerType>('developer');
  const [adPlan, setAdPlan] = useState<SubscriptionPlanId>('3_months');

  const [discountType, setDiscountType] = useState<DiscountType>('none');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [proofBusy, setProofBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedStorePlan =
    storePlanOptions.find((p) => p.id === subscriptionPlan) || storePlanOptions[0];
  const selectedAdPlan =
    adMode === 'store'
      ? adPlanOptions.find((p) => p.id === adPlan) || adPlanOptions[0]
      : null;

  const subtotalPrice = selectedStorePlan.price + (selectedAdPlan ? selectedAdPlan.price : 0);
  const parsedDiscountVal = Math.max(
    0,
    Math.round(Number(discountValueInput.replace(/[^0-9]/g, '')) || 0)
  );
  const clampedDiscountVal =
    discountType === 'percent' ? Math.min(100, parsedDiscountVal) : parsedDiscountVal;
  const finalTotalPrice = applyDiscountToAmount(
    subtotalPrice,
    discountType,
    clampedDiscountVal
  );
  const extraDiscountAmount = Math.max(0, subtotalPrice - finalTotalPrice);

  const handleProofFileChange = async (file?: File) => {
    if (!file) return;
    setFormError('');
    setProofBusy(true);
    try {
      const compressed = await compressProofImageFile(file);
      setPaymentProofUrl(compressed);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses gambar bukti pembayaran.'
      );
    } finally {
      setProofBusy(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = storeName.trim();
    const cleanStaffId = staffUserId.trim();
    const cleanStaffPass = staffPassword.trim();
    const cleanOwnerId = ownerUserId.trim();
    const cleanOwnerPass = ownerPassword.trim();

    if (!cleanName || cleanStaffId.length < 2 || cleanStaffPass.length < 4) {
      setFormError(
        'Nama toko, User ID pegawai (min. 2 karakter), dan password pegawai (min. 4 karakter) wajib diisi.'
      );
      return;
    }
    if (cleanOwnerId.length < 2 || cleanOwnerPass.length < 4) {
      setFormError(
        'User ID Menu Owner (min. 2 karakter) dan password Menu Owner (min. 4 karakter) wajib diisi.'
      );
      return;
    }
    if (cleanStaffId.toLowerCase() === cleanOwnerId.toLowerCase()) {
      setFormError('User ID Menu Pegawai Toko dan User ID Menu Owner tidak boleh sama.');
      return;
    }
    const reserved = new Set(['280308', 'trial account']);
    if (
      reserved.has(cleanStaffId.toLowerCase()) ||
      reserved.has(cleanOwnerId.toLowerCase())
    ) {
      setFormError('User ID "280308" dan "trial account" dicadangkan oleh sistem.');
      return;
    }

    try {
      await onSubmit({
        storeName: cleanName,
        staffUserId: cleanStaffId,
        staffPassword: cleanStaffPass,
        ownerUserId: cleanOwnerId,
        ownerPassword: cleanOwnerPass,
        subscriptionPlan: selectedStorePlan.id,
        subscriptionBasePrice: selectedStorePlan.basePrice,
        subscriptionPrice: selectedStorePlan.price,
        adMode,
        adPlan: adMode === 'store' ? selectedAdPlan?.id || '3_months' : null,
        adBasePrice: selectedAdPlan ? selectedAdPlan.basePrice : 0,
        adPrice: selectedAdPlan ? selectedAdPlan.price : 0,
        discountType,
        discountValue: discountType === 'none' ? 0 : clampedDiscountVal,
        finalTotalPrice,
        paymentNote: paymentNote.trim(),
        paymentProofUrl,
      });
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim pendaftaran toko.'
      );
    }
  };

  return (
    <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-7 space-y-6 shadow-[0_14px_36px_rgba(148,163,184,0.18)] animate-pastel-enter">
      <div className="flex items-start justify-between gap-3 border-b border-sky-100 pb-4">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#0284C7] shrink-0" />
            {mode === 'developer'
              ? 'Register Toko Pelanggan Baru'
              : 'Ajukan Pendaftaran Toko Baru'}
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed">
            {mode === 'developer'
              ? 'Isi identitas toko, akun Pegawai & Owner, Paket Toko Terdaftar, serta Paket Iklan Berbayar untuk langsung mengaktifkan toko.'
              : 'Lengkapi data toko, kredensial awal Owner & Pegawai, serta pilihan paket. Pengajuan akan masuk ke antrean Pengembang untuk disetujui.'}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
            aria-label="Tutup form pendaftaran"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {formError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
          {formError}
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-6">
        {/* 1. Identitas Toko & Akun Pegawai */}
        <div className="space-y-3">
          <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide">
            1. Data Toko &amp; Akun Pegawai Toko
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Nama Toko *
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Contoh: Toko Bayi Ceria"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                User ID Menu Pegawai Toko *
              </label>
              <input
                type="text"
                required
                value={staffUserId}
                onChange={(e) => setStaffUserId(e.target.value)}
                placeholder="Contoh: ceria01"
                autoCapitalize="none"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm font-mono bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Password Menu Pegawai Toko *
              </label>
              <input
                type="text"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm font-mono bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2. Akun Khusus Menu Owner */}
        <div className="rounded-3xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-3">
          <p className="text-xs font-extrabold text-[#0369A1]">
            2. Kredensial Awal Menu Owner (Dashboard Pemilik Toko)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                User ID Menu Owner *
              </label>
              <input
                type="text"
                required
                value={ownerUserId}
                onChange={(e) => setOwnerUserId(e.target.value)}
                placeholder="Contoh: owner_ceria"
                autoCapitalize="none"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Password Menu Owner *
              </label>
              <input
                type="text"
                required
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 3. Paket Toko Terdaftar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#0284C7]" />
              3. Paket Toko Terdaftar (Langganan)
            </h4>
            {effectivePricing.storeDiscountType !== 'none' &&
              effectivePricing.storeDiscountValue > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                  <Sparkles className="w-3 h-3" />
                  Promo Paket Toko Aktif (
                  {effectivePricing.storeDiscountType === 'percent'
                    ? `${effectivePricing.storeDiscountValue}%`
                    : formatRupiah(effectivePricing.storeDiscountValue)}
                  )
                </span>
              )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {storePlanOptions.map((plan) => {
              const selected = subscriptionPlan === plan.id;
              const hasPromo = plan.price < plan.basePrice;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSubscriptionPlan(plan.id)}
                  className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[120px] btn-pastel-spring ${
                    selected
                      ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70 shadow-sm'
                      : 'border-sky-200 bg-white hover:border-sky-300 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-extrabold text-[#1E293B] text-base">
                      {plan.label}
                    </span>
                    {selected && <CheckCircle2 className="w-5 h-5 text-[#0284C7] shrink-0" />}
                  </div>
                  <div className="mt-2">
                    {hasPromo && (
                      <p className="text-xs font-mono text-slate-400 line-through">
                        {formatRupiah(plan.basePrice)}
                      </p>
                    )}
                    <p className="font-mono text-xl font-extrabold text-[#0369A1] tabular-nums">
                      {plan.priceLabel}
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      Masa aktif {plan.months} bulan
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Paket Iklan Berbayar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide flex items-center gap-1.5">
              <Film className="w-4 h-4 text-[#0284C7]" />
              4. Paket Iklan Berbayar
            </h4>
            {effectivePricing.adDiscountType !== 'none' &&
              effectivePricing.adDiscountValue > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold">
                  <Tag className="w-3 h-3" />
                  Promo Iklan Aktif (
                  {effectivePricing.adDiscountType === 'percent'
                    ? `${effectivePricing.adDiscountValue}%`
                    : formatRupiah(effectivePricing.adDiscountValue)}
                  )
                </span>
              )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setAdMode('store')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'store'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#0369A1]">
                  Iklan Toko
                </span>
                {adMode === 'store' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Toko mengelola sendiri 10 video &amp; 10 banner di Portal Pegawai (3/6/12 bln).
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAdMode('developer')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'developer'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#1E293B]">
                  Iklan Pengembang
                </span>
                {adMode === 'developer' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Menampilkan 10 video &amp; 10 banner yang dikelola langsung oleh Pengembang.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAdMode('none')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'none'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#475569]">
                  Tanpa Paket Iklan
                </span>
                {adMode === 'none' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Toko aktif tanpa slot iklan promosi tambahan saat ini.
              </p>
            </button>
          </div>

          {adMode === 'store' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {adPlanOptions.map((plan) => {
                const selected = adPlan === plan.id;
                const hasPromo = plan.price < plan.basePrice;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setAdPlan(plan.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer btn-pastel-spring ${
                      selected
                        ? 'border-[#38BDF8] bg-[#F0F9FF] shadow-xs'
                        : 'border-sky-200 bg-white hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-[#1E293B]">
                        {plan.label}
                      </span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
                    </div>
                    {hasPromo && (
                      <p className="text-[11px] font-mono text-slate-400 line-through mt-1">
                        {formatRupiah(plan.basePrice)}
                      </p>
                    )}
                    <p className="font-mono text-lg font-extrabold text-[#0369A1] tabular-nums mt-0.5">
                      {plan.priceLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Tambahan Diskon & Pembayaran */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-[#F0F9FF]/70 border border-sky-200 p-4 space-y-3">
            <h4 className="font-display text-sm font-extrabold text-[#1E293B] flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-[#0284C7]" />
              5. Tambahan Diskon Khusus (Opsional)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Jenis Diskon
                </label>
                <select
                  value={discountType}
                  onChange={(e) => {
                    const nextType = e.target.value as DiscountType;
                    setDiscountType(nextType);
                    if (nextType === 'none') setDiscountValueInput('');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 bg-white text-sm font-semibold text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value="none">Tanpa Diskon Tambahan</option>
                  <option value="percent">Diskon Persen (%)</option>
                  <option value="nominal">Potongan Nominal (Rp)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {discountType === 'percent'
                    ? 'Nilai Diskon (%)'
                    : discountType === 'nominal'
                      ? 'Potongan Harga (Rp)'
                      : 'Nilai Diskon'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : 1000000000}
                  disabled={discountType === 'none'}
                  value={discountValueInput}
                  onChange={(e) => setDiscountValueInput(e.target.value)}
                  placeholder={discountType === 'percent' ? 'cth: 10' : 'cth: 100000'}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 bg-white text-sm font-mono text-[#1E293B] disabled:bg-slate-100 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1">
                Catatan Pembayaran
              </label>
              <textarea
                rows={2}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Contoh: Transfer BCA Rp 450.000 a.n. Bunda Ceria (Lunas)"
                className="w-full p-3 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Foto Bukti Pembayaran (Opsional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring">
                  <ImagePlus className="w-4 h-4 text-[#0284C7]" />
                  <span>{proofBusy ? 'Memproses...' : 'Unggah Bukti Transfer'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={proofBusy}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleProofFileChange(f);
                    }}
                  />
                </label>
                {paymentProofUrl && (
                  <button
                    type="button"
                    onClick={() => setPaymentProofUrl('')}
                    className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Foto
                  </button>
                )}
              </div>
              {paymentProofUrl && (
                <div className="mt-2.5 rounded-2xl overflow-hidden border border-sky-200 bg-white max-w-[220px] p-1">
                  <img
                    src={paymentProofUrl}
                    alt="Pratinjau bukti pembayaran"
                    className="w-full h-32 object-contain rounded-xl"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 6. Ringkasan Total Biaya */}
          <div className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border border-sky-200 text-[#1E293B] p-5 flex flex-col justify-between space-y-4 shadow-[0_12px_28px_rgba(148,163,184,0.16)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-sky-200/80 pb-3">
                <Receipt className="w-5 h-5 text-[#0284C7]" />
                <h4 className="font-display font-extrabold text-base text-[#1E293B]">
                  Ringkasan Paket &amp; Total Biaya
                </h4>
              </div>

              <div className="space-y-2 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">Paket Toko ({selectedStorePlan.label})</span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {formatRupiah(selectedStorePlan.price)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">
                    Paket Iklan (
                    {adMode === 'store' && selectedAdPlan
                      ? `Iklan Toko ${selectedAdPlan.months} bln`
                      : adMode === 'developer'
                        ? 'Iklan Pengembang'
                        : 'Tanpa Iklan'}
                    )
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {selectedAdPlan ? formatRupiah(selectedAdPlan.price) : 'Rp 0'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-sky-200/80">
                  <span className="text-[#475569]">Subtotal</span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {formatRupiah(subtotalPrice)}
                  </span>
                </div>
                {extraDiscountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700">
                    <span>
                      Tambahan Diskon (
                      {discountType === 'percent'
                        ? `${clampedDiscountVal}%`
                        : formatRupiah(clampedDiscountVal)}
                      )
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      -{formatRupiah(extraDiscountAmount)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white/85 border border-sky-200 p-4 shadow-xs">
              <p className="text-xs text-[#475569] font-semibold">Total Biaya Akhir</p>
              <p className="font-mono text-2xl sm:text-3xl font-black text-[#0369A1] tabular-nums mt-0.5">
                {formatRupiah(finalTotalPrice)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end gap-3 pt-2 border-t border-sky-100">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold inline-flex items-center justify-center cursor-pointer btn-pastel-spring"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || proofBusy}
            className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold inline-flex items-center justify-center cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
          >
            {submitting
              ? mode === 'developer'
                ? 'Mendaftarkan & Mengaktifkan...'
                : 'Mengirim Pengajuan...'
              : mode === 'developer'
                ? 'Daftarkan & Aktifkan Toko'
                : 'Kirim Pengajuan Toko'}
          </button>
        </div>
      </form>
    </div>
  );
};
