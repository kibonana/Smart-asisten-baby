import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Crown,
  Loader2,
  RotateCcw,
  ShoppingBag,
  Star,
  Stethoscope,
} from 'lucide-react';
import { formatRupiah, QUICK_PRIORITIES } from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type { AIComparisonResult, ProductRecord, StorePublicInfo } from '../types';
import { PriorityIcon } from './MockupIcons';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

interface ComparisonResultViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isTrialMode?: boolean;
  selectedProducts: ProductRecord[];
  onBackToCatalog: () => void;
  onRemoveProduct: (product: ProductRecord) => void;
  onBuyProduct?: (product: ProductRecord) => void;
  onOpenRating: () => void;
}

export const ComparisonResultView: React.FC<ComparisonResultViewProps> = ({
  store,
  sessionId,
  isTrialMode = false,
  selectedProducts,
  onBackToCatalog,
  onRemoveProduct,
  onBuyProduct,
  onOpenRating,
}) => {
  const trialBadgeEnabled = Boolean(isTrialMode || store.isTrial);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [customNeed, setCustomNeed] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<AIComparisonResult | null>(null);
  const hasTriggeredInitial = useRef(false);

  const runAIComparison = async (prioritiesOverride?: string[], needOverride?: string) => {
    if (selectedProducts.length < 2) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setResult(null);
      setErrorMsg('Perangkat sedang offline. Periksa koneksi internet Anda lalu coba lagi.');
      return;
    }
    const compactInStockProducts = dataRepository.prepareComparisonProductsForAI(
      store.id,
      selectedProducts
    );
    if (compactInStockProducts.length < 2) {
      setResult(null);
      setErrorMsg(
        'Pilih minimal 2 produk aktif dengan stok tersedia pada toko ini untuk dibandingkan oleh AI.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg('');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch('/api/ai/compare', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: store.id,
          store_id: store.id,
          sessionId,
          products: compactInStockProducts,
          priorities: prioritiesOverride ?? selectedPriorities,
          customNeed: needOverride ?? customNeed,
        }),
      });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }
      if (!res.ok) {
        throw new Error(
          data?.error ||
            `Layanan Cloudflare Workers AI gagal merespons (HTTP ${res.status}). Silakan coba lagi.`
        );
      }
      if (!data?.comparison) {
        throw new Error('Respons perbandingan AI tidak lengkap. Silakan coba lagi.');
      }
      setResult(data.comparison);
      if (sessionId) {
        dataRepository
          .logActivity(
            store.id,
            sessionId,
            'compare_ai',
            data.comparison?.recommendedProductId || null,
            {
              productIds: compactInStockProducts.map((p) => p.id),
              priorities: prioritiesOverride ?? selectedPriorities,
            }
          )
          .catch(() => {});
      }
    } catch (err: any) {
      setResult(null);
      const msg =
        err?.name === 'AbortError'
          ? 'Permintaan ke layanan Cloudflare Workers AI melebihi batas waktu. Silakan coba lagi.'
          : err?.message || 'Gagal menjalankan analisis AI.';
      setErrorMsg(msg);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!hasTriggeredInitial.current && selectedProducts.length >= 2) {
      hasTriggeredInitial.current = true;
      runAIComparison();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePriority = (label: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const recommendedProduct = selectedProducts.find((p) => p.id === result?.recommendedProductId);

  return (
    <main className="w-full max-w-6xl 2xl:max-w-[1520px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-8 space-y-6">
      {/* Header Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pastel-enter">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[46px] sm:min-h-[48px] px-4 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(148,163,184,0.16)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B]">
              Hasil Rekomendasi &amp; Perbandingan AI
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              Membandingkan {selectedProducts.length} produk pilihan berdasarkan data terverifikasi toko
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRating}
          className="min-h-[46px] sm:min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(251,191,36,0.22)] btn-pastel-spring"
        >
          <Star className="w-4 h-4 text-[#B45309] fill-[#F59E0B]" />
          Selesai &amp; Beri Penilaian
        </button>
      </div>

      {/* Selected Products Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pastel-enter stagger-1">
        {selectedProducts.map((product) => (
          <div
            key={product.id}
            className={`bg-white/95 rounded-3xl border p-4 flex items-center gap-4 shadow-[0_12px_30px_rgba(148,163,184,0.16)] ${
              result?.recommendedProductId === product.id
                ? 'border-[#FCD34D] ring-2 ring-[#FEF3C7]'
                : 'border-sky-200'
            }`}
          >
            <ProductVisual
              categorySlug={product.categorySlug}
              photoUrl={product.primaryPhotoUrl}
              alt={product.name}
              className="w-20 h-20 rounded-2xl shrink-0 border border-sky-100"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-[#475569] truncate">
                {product.brand} · {product.sizeVolume}
              </p>
              <h2 className="font-display font-bold text-[#1E293B] text-sm sm:text-base truncate">
                {product.name}
              </h2>
              <p className="font-mono font-bold text-[#0369A1] text-base tabular-nums mt-0.5">
                {formatRupiah(product.storePrice)}
              </p>
              {selectedProducts.length > 2 && (
                <button
                  type="button"
                  onClick={() => onRemoveProduct(product)}
                  className="text-xs text-[#475569] hover:text-rose-600 mt-1 underline cursor-pointer"
                >
                  Hapus dari perbandingan
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Consumer Needs Customizer */}
      <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter stagger-2">
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="compare_priority"
          positionClass="top-3 right-3"
        />
        <div className="pr-8">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
            Apa yang paling penting untuk Anda?
          </h2>
          <p className="text-xs sm:text-sm text-[#475569]">
            Pilih prioritas atau tulis kondisi bayi agar AI memberikan rekomendasi paling cocok.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {QUICK_PRIORITIES.map((chip) => {
            const active = selectedPriorities.includes(chip.label);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => togglePriority(chip.label)}
                className={`min-h-[68px] p-3 rounded-2xl text-xs sm:text-sm font-semibold border transition-all flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer btn-pastel-spring ${
                  active
                    ? 'bg-[#E0F2FE] text-[#0369A1] border-[#38BDF8] ring-2 ring-[#BAE6FD]'
                    : 'bg-[#F8FAFC] text-[#1E293B] border-sky-100 hover:border-[#7DD3FC]'
                }`}
              >
                <PriorityIcon id={chip.id} className="w-5 h-5" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={customNeed}
            onChange={(e) => setCustomNeed(e.target.value)}
            placeholder="Contoh: Bayi usia 3 bulan sering kembung, atau kulit mudah ruam..."
            className="flex-1 min-h-[48px] px-5 py-2.5 rounded-full bg-[#F8FAFC] border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-sm text-[#1E293B] placeholder:text-slate-400"
          />
          <button
            type="button"
            disabled={loading || selectedProducts.length < 2}
            onClick={() => runAIComparison()}
            className="min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] disabled:opacity-60 border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Menganalisis...
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                Rekomendasikan untuk Saya →
              </>
            )}
          </button>
        </div>
      </section>

      {/* AI Output State */}
      {loading && (
        <section className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-3 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
          <Loader2 className="w-10 h-10 text-[#0284C7] animate-spin mx-auto" />
          <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
            AI sedang membandingkan produk secara objektif...
          </h3>
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            Membaca komposisi, ukuran, harga toko, manfaat, dan kecocokan dengan kebutuhan Anda.
          </p>
        </section>
      )}

      {errorMsg && !loading && (
        <section className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-rose-800 space-y-3 shadow-xs">
          <p className="font-semibold text-sm">{errorMsg}</p>
          <button
            type="button"
            onClick={() => runAIComparison()}
            className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer btn-pastel-spring"
          >
            Coba Lagi
          </button>
        </section>
      )}

      {result && !loading && (
        <div className="space-y-6 animate-pastel-enter">
          {/* Butter Yellow "Rekomendasi Utama" Banner */}
          <section className="relative bg-gradient-to-br from-[#FFFBEB] via-white to-[#F0F9FF] rounded-3xl border border-[#FDE68A] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center gap-6 shadow-[0_16px_40px_rgba(148,163,184,0.18)]">
            <TrialInfoBadge
              enabled={trialBadgeEnabled}
              featureKey="compare_result"
              positionClass="top-3 right-3"
            />
            {recommendedProduct && (
              <ProductVisual
                categorySlug={recommendedProduct.categorySlug}
                photoUrl={recommendedProduct.primaryPhotoUrl}
                alt={recommendedProduct.name}
                fit="contain"
                className="w-28 h-28 sm:w-36 sm:h-36 2xl:w-44 2xl:h-44 rounded-2xl border border-[#FDE68A] bg-white shrink-0"
              />
            )}
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 text-[#92400E] text-sm font-extrabold mb-2">
                <Crown className="w-5 h-5 text-[#D97706] fill-[#FDE68A]" />
                <span>Rekomendasi Utama</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E293B] mb-1.5">
                {result.recommendedProductName}
              </h2>
              <p className="text-base font-bold text-[#0369A1] mb-2">{result.summaryHeadline}</p>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                {result.recommendationReason}
              </p>
              {recommendedProduct && onBuyProduct && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={recommendedProduct.stockQty <= 0}
                    onClick={() => onBuyProduct(recommendedProduct)}
                    className="min-h-[46px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center gap-2 transition-all cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    {recommendedProduct.stockQty <= 0 ? 'Stok Habis' : 'Beli Produk Rekomendasi'}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Medical Consultation Guardrail */}
          {(result.requiresHealthcareConsultation || result.medicalConsultNotice) && (
            <section className="bg-[#FFFBEB] rounded-3xl border border-[#FDE68A] p-5 flex items-start gap-3.5 shadow-xs">
              <Stethoscope className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-[#78350F] leading-relaxed">
                <p className="font-bold mb-1">Konsultasi Tenaga Kesehatan</p>
                <p>
                  {result.medicalConsultNotice ||
                    'Untuk kondisi alergi, penyakit, keluhan pencernaan, atau pemilihan susu bayi berdasarkan kondisi medis, silakan berkonsultasi terlebih dahulu dengan dokter anak atau tenaga kesehatan.'}
                </p>
              </div>
            </section>
          )}

          {/* Key Differences & Kesimpulan AI Side-by-Side */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white/95 rounded-3xl border border-sky-200 p-6 shadow-[0_14px_34px_rgba(148,163,184,0.15)]">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B] mb-3">
                Perbandingan Singkat &amp; Perbedaan Utama
              </h3>
              <ul className="space-y-2.5 text-sm text-[#475569]">
                {result.keyDifferences.map((diff, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                    <span>{diff}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5] rounded-3xl border border-sky-200 p-6 shadow-[0_14px_34px_rgba(148,163,184,0.15)]">
              <h3 className="font-display text-lg font-extrabold text-[#0369A1] mb-2 flex items-center gap-2">
                <Bot className="w-5 h-5 text-[#0284C7]" />
                Kesimpulan AI &amp; Harga/Ukuran
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {result.sizeAndPriceComparison}
              </p>
            </div>
          </section>

          {/* Structured Side-by-Side Comparison Breakdown */}
          <section className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="px-6 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200 text-[#1E293B]">
              <h3 className="font-display text-lg font-extrabold">
                Rincian Perbandingan per Produk
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-sky-100">
              {result.productBreakdowns.map((item) => {
                const isRecommended = item.productId === result.recommendedProductId;
                return (
                  <div
                    key={item.productId}
                    className={`p-6 space-y-4 ${isRecommended ? 'bg-[#F0F9FF]/70' : 'bg-white'}`}
                  >
                    <div>
                      <p className="text-xs font-medium text-[#475569]">
                        {item.brand} · {item.sizeVolume}
                      </p>
                      <h4 className="font-display text-lg font-extrabold text-[#1E293B] mt-0.5">
                        {item.productName}
                      </h4>
                      <p className="font-mono text-lg font-bold text-[#0369A1] tabular-nums mt-1">
                        {formatRupiah(item.storePrice)}
                      </p>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-[#1E293B] mb-1">Komposisi / Spesifikasi</p>
                      <p className="text-[#475569] leading-relaxed">{item.compositionOrSpecs}</p>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-emerald-700 mb-1">Manfaat &amp; Keunggulan</p>
                      <ul className="space-y-1 text-[#475569] list-disc pl-4">
                        {item.pros.map((pro, i) => (
                          <li key={i}>{pro}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-[#1E293B] mb-1">
                        Kekurangan / Keterbatasan
                      </p>
                      <ul className="space-y-1 text-[#475569] list-disc pl-4">
                        {item.consOrLimitations.map((con, i) => (
                          <li key={i}>{con}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-sky-100 text-sm">
                      <p className="font-semibold text-[#1E293B] mb-1">Kecocokan Kebutuhan</p>
                      <p className="text-[#475569]">{item.suitabilityScoreNote}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Missing Info Transparency Note */}
          {result.missingDataNotes && result.missingDataNotes.length > 0 && (
            <section className="bg-white/95 rounded-3xl border border-sky-200 p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
              <div className="text-sm text-[#475569]">
                <p className="font-semibold text-[#1E293B] mb-1">
                  Catatan Ketersediaan Informasi
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {result.missingDataNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
};
