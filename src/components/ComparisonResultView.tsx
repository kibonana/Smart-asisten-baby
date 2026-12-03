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
    <main className="w-full max-w-6xl 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header Navigation matching Mockup Panels 4 & 5 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Hasil Rekomendasi &amp; Perbandingan AI
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Membandingkan {selectedProducts.length} produk pilihan berdasarkan data terverifikasi toko
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRating}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          Selesai &amp; Beri Penilaian
        </button>
      </div>

      {/* Selected Products Strip (Mockup Panel 4) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {selectedProducts.map((product) => (
          <div
            key={product.id}
            className={`bg-white rounded-2xl border p-4 flex items-center gap-4 ${
              result?.recommendedProductId === product.id
                ? 'border-[#1D63DC] ring-2 ring-[#1D63DC]/20'
                : 'border-slate-200'
            }`}
          >
            <ProductVisual
              categorySlug={product.categorySlug}
              photoUrl={product.primaryPhotoUrl}
              alt={product.name}
              className="w-20 h-20 rounded-xl shrink-0 border border-slate-100"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500 truncate">
                {product.brand} · {product.sizeVolume}
              </p>
              <h2 className="font-display font-bold text-slate-900 text-sm sm:text-base truncate">
                {product.name}
              </h2>
              <p className="font-mono font-bold text-[#0F4C81] text-base tabular-nums mt-0.5">
                {formatRupiah(product.storePrice)}
              </p>
              {selectedProducts.length > 2 && (
                <button
                  type="button"
                  onClick={() => onRemoveProduct(product)}
                  className="text-xs text-slate-500 hover:text-red-600 mt-1 underline cursor-pointer"
                >
                  Hapus dari perbandingan
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Consumer Needs Customizer with Mockup Priority Icons */}
      <section className="relative bg-white rounded-3xl border border-sky-100 p-5 sm:p-6 space-y-4">
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="compare_priority"
          positionClass="top-3 right-3"
        />
        <div className="pr-8">
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
            Apa yang paling penting untuk Anda?
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Pilih prioritas atau tulis kondisi bayi agar AI memberikan rekomendasi paling cocok.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {QUICK_PRIORITIES.map((chip) => {
            const active = selectedPriorities.includes(chip.label);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => togglePriority(chip.label)}
                className={`min-h-[68px] p-3 rounded-2xl text-xs sm:text-sm font-semibold border transition-all flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer ${
                  active
                    ? 'bg-[#EBF3FE] text-[#1D63DC] border-[#1D63DC] ring-2 ring-[#1D63DC]/15'
                    : 'bg-[#F8FBFE] text-slate-700 border-slate-200 hover:border-sky-300'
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
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#F8FBFE] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="button"
            disabled={loading || selectedProducts.length < 2}
            onClick={() => runAIComparison()}
            className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#1D63DC] hover:bg-[#1754BE] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
        <section className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <Loader2 className="w-10 h-10 text-[#1D63DC] animate-spin mx-auto" />
          <h3 className="font-display text-lg font-bold text-slate-900">
            AI sedang membandingkan produk secara objektif...
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Membaca komposisi, ukuran, harga toko, manfaat, dan kecocokan dengan kebutuhan Anda.
          </p>
        </section>
      )}

      {errorMsg && !loading && (
        <section className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-800 space-y-3">
          <p className="font-semibold text-sm">{errorMsg}</p>
          <button
            type="button"
            onClick={() => runAIComparison()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold cursor-pointer"
          >
            Coba Lagi
          </button>
        </section>
      )}

      {result && !loading && (
        <div className="space-y-6">
          {/* Golden "Rekomendasi Utama" Banner matching Mockup Panel 5 */}
          <section className="relative bg-gradient-to-br from-amber-50 via-[#FFFBEB] to-sky-50 rounded-3xl border border-amber-200 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center gap-6">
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
                className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl border border-amber-200 bg-white shrink-0"
              />
            )}
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 text-amber-900 text-sm font-bold mb-2">
                <Crown className="w-5 h-5 text-amber-500 fill-amber-400" />
                <span>Rekomendasi Utama</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-1.5">
                {result.recommendedProductName}
              </h2>
              <p className="text-base font-semibold text-slate-800 mb-2">{result.summaryHeadline}</p>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {result.recommendationReason}
              </p>
              {recommendedProduct && onBuyProduct && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={recommendedProduct.stockQty <= 0}
                    onClick={() => onBuyProduct(recommendedProduct)}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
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
            <section className="bg-amber-50 rounded-2xl border border-amber-200 p-5 flex items-start gap-3.5">
              <Stethoscope className="w-6 h-6 text-amber-800 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950 leading-relaxed">
                <p className="font-bold mb-1">Konsultasi Tenaga Kesehatan</p>
                <p>
                  {result.medicalConsultNotice ||
                    'Untuk kondisi alergi, penyakit, keluhan pencernaan, atau pemilihan susu bayi berdasarkan kondisi medis, silakan berkonsultasi terlebih dahulu dengan dokter anak atau tenaga kesehatan.'}
                </p>
              </div>
            </section>
          )}

          {/* Key Differences & Kesimpulan AI Side-by-Side (Mockup Panel 5) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="font-display text-lg font-bold text-slate-900 mb-3">
                Perbandingan Singkat &amp; Perbedaan Utama
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {result.keyDifferences.map((diff, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{diff}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-[#EDF5FF] to-white rounded-2xl border border-sky-200 p-6">
              <h3 className="font-display text-lg font-bold text-[#0F4C81] mb-2 flex items-center gap-2">
                <Bot className="w-5 h-5 text-[#1D63DC]" />
                Kesimpulan AI &amp; Harga/Ukuran
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {result.sizeAndPriceComparison}
              </p>
            </div>
          </section>

          {/* Structured Side-by-Side Comparison Breakdown */}
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Rincian Perbandingan per Produk
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              {result.productBreakdowns.map((item) => {
                const isRecommended = item.productId === result.recommendedProductId;
                return (
                  <div
                    key={item.productId}
                    className={`p-6 space-y-4 ${isRecommended ? 'bg-sky-50/40' : 'bg-white'}`}
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {item.brand} · {item.sizeVolume}
                      </p>
                      <h4 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {item.productName}
                      </h4>
                      <p className="font-mono text-lg font-bold text-[#0F4C81] tabular-nums mt-1">
                        {formatRupiah(item.storePrice)}
                      </p>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-slate-900 mb-1">Komposisi / Spesifikasi</p>
                      <p className="text-slate-600 leading-relaxed">{item.compositionOrSpecs}</p>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-emerald-800 mb-1">Manfaat &amp; Keunggulan</p>
                      <ul className="space-y-1 text-slate-700 list-disc pl-4">
                        {item.pros.map((pro, i) => (
                          <li key={i}>{pro}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-slate-800 mb-1">
                        Kekurangan / Keterbatasan
                      </p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {item.consOrLimitations.map((con, i) => (
                          <li key={i}>{con}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-slate-100 text-sm">
                      <p className="font-semibold text-slate-900 mb-1">Kecocokan Kebutuhan</p>
                      <p className="text-slate-700">{item.suitabilityScoreNote}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Missing Info Transparency Note */}
          {result.missingDataNotes && result.missingDataNotes.length > 0 && (
            <section className="bg-slate-100 rounded-2xl border border-slate-200 p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
              <div className="text-sm text-slate-700">
                <p className="font-semibold text-slate-900 mb-1">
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
