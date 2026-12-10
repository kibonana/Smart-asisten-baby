import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Crown,
  Film,
  Loader2,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  Stethoscope,
} from 'lucide-react';
import { formatRupiah, QUICK_PRIORITIES } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';
import type { AIComparisonResult, ProductRecord, StorePublicInfo } from '../types';
import { PriorityIcon } from './MockupIcons';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

const COMPARE_COPY: Record<
  AppLanguage,
  {
    defaultHeadline: string;
    standardSize: string;
    offlineErr: string;
    minTwoErr: string;
    aiHttpErr: string;
    aiIncompleteErr: string;
    aiTimeoutErr: string;
    aiFailErr: string;
    backToCatalog: string;
    title: string;
    subtitle: string;
    rateBtn: string;
    removeFromCompare: string;
    priorityTitle: string;
    prioritySubtitle: string;
    customNeedPlaceholder: string;
    analyzingBtn: string;
    recommendBtn: string;
    loadingTitle: string;
    loadingSubtitle: string;
    retryBtn: string;
    mainRecBadge: string;
    outOfStock: string;
    buyRecommended: string;
    healthNoticeTitle: string;
    healthNoticeFallback: string;
    keyDiffTitle: string;
    aiPriceTitle: string;
    breakdownTitle: string;
    compSpecsTitle: string;
    prosTitle: string;
    consTitle: string;
    suitabilityTitle: string;
    missingInfoTitle: string;
    watchAdRecommendBtn: string;
    useOneTimeAiBtn: string;
    watchAdRetryBtn: string;
    watchAdReRunHint: string;
    oneTimeAiReadyHint: string;
    needAdGateTitle: string;
    needAdGateDesc: string;
  }
> = {
  id: {
    defaultHeadline: 'Hasil Perbandingan Produk',
    standardSize: 'Standar',
    offlineErr: 'Perangkat sedang offline. Periksa koneksi internet Anda lalu coba lagi.',
    minTwoErr: 'Pilih minimal 2 produk aktif dengan stok tersedia pada toko ini untuk dibandingkan oleh AI.',
    aiHttpErr: 'Layanan AI gagal merespons (HTTP {{status}}). Silakan coba lagi.',
    aiIncompleteErr: 'Respons perbandingan AI tidak lengkap. Silakan coba lagi.',
    aiTimeoutErr: 'Permintaan ke layanan AI melebihi batas waktu. Silakan coba lagi.',
    aiFailErr: 'Gagal menjalankan analisis AI.',
    backToCatalog: 'Kembali ke Katalog',
    title: 'Hasil Rekomendasi & Perbandingan AI',
    subtitle: 'Membandingkan {{count}} produk pilihan berdasarkan data terverifikasi toko',
    rateBtn: 'Selesai & Beri Penilaian',
    removeFromCompare: 'Hapus dari perbandingan',
    priorityTitle: 'Apa yang paling penting untuk Anda?',
    prioritySubtitle: 'Pilih prioritas atau tulis kondisi bayi agar AI memberikan rekomendasi paling cocok.',
    customNeedPlaceholder: 'Contoh: Bayi usia 3 bulan sering kembung, atau kulit mudah ruam...',
    analyzingBtn: 'Menganalisis...',
    recommendBtn: 'Rekomendasikan untuk Saya →',
    loadingTitle: 'AI sedang membandingkan produk secara objektif...',
    loadingSubtitle: 'Membaca komposisi, ukuran, harga toko, manfaat, dan kecocokan dengan kebutuhan Anda.',
    retryBtn: 'Coba Lagi',
    mainRecBadge: 'Rekomendasi Utama',
    outOfStock: 'Stok Habis',
    buyRecommended: 'Beli Produk Rekomendasi',
    healthNoticeTitle: 'Konsultasi Tenaga Kesehatan',
    healthNoticeFallback:
      'Untuk kondisi alergi, penyakit, keluhan pencernaan, atau pemilihan susu bayi berdasarkan kondisi medis, silakan berkonsultasi terlebih dahulu dengan dokter anak atau tenaga kesehatan.',
    keyDiffTitle: 'Perbandingan Singkat & Perbedaan Utama',
    aiPriceTitle: 'Kesimpulan AI & Harga/Ukuran',
    breakdownTitle: 'Rincian Perbandingan per Produk',
    compSpecsTitle: 'Komposisi / Spesifikasi',
    prosTitle: 'Manfaat & Keunggulan',
    consTitle: 'Kekurangan / Keterbatasan',
    suitabilityTitle: 'Kecocokan Kebutuhan',
    missingInfoTitle: 'Catatan Ketersediaan Informasi',
    watchAdRecommendBtn: 'Tonton Iklan · 1x Fitur AI',
    useOneTimeAiBtn: 'Gunakan 1x Fitur AI →',
    watchAdRetryBtn: 'Tonton 1 Iklan & Coba Lagi',
    watchAdReRunHint:
      'Setelah digunakan, fitur AI kembali ke pengaturan awal. Tonton 1 video iklan (tanpa skip) untuk mendapatkan 1x fitur AI lagi.',
    oneTimeAiReadyHint:
      '1x Fitur AI sudah terbuka! Klik tombol di atas untuk langsung menganalisis.',
    needAdGateTitle: 'Tonton 1 Video Iklan untuk Menggunakan Fitur AI',
    needAdGateDesc:
      'Klik tombol di bawah untuk memutar 1 video iklan (tanpa skip) dan membuka akses 1x fitur AI.',
  },
  zh: {
    defaultHeadline: '产品对比结果',
    standardSize: '标准',
    offlineErr: '设备当前处于离线状态。请检查网络连接后再试。',
    minTwoErr: '请至少选择 2 件本店有现货的在售商品进行 AI 对比。',
    aiHttpErr: 'AI 服务响应失败 (HTTP {{status}})。请重试。',
    aiIncompleteErr: 'AI 对比响应不完整，请重试。',
    aiTimeoutErr: 'AI 服务请求超时，请重试。',
    aiFailErr: '运行 AI 分析失败。',
    backToCatalog: '返回目录',
    title: 'AI 智能推荐与对比结果',
    subtitle: '基于门店已验证数据对比您选择的 {{count}} 件商品',
    rateBtn: '完成并评分',
    removeFromCompare: '移出对比',
    priorityTitle: '您最看重哪些方面？',
    prioritySubtitle: '选择优先需求或填写宝宝情况，让 AI 为您提供最合适的推荐。',
    customNeedPlaceholder: '例如：3个月宝宝容易胀气，或皮肤易发红疹...',
    analyzingBtn: '分析中...',
    recommendBtn: '为我推荐 →',
    loadingTitle: 'AI 正在客观对比产品...',
    loadingSubtitle: '正在分析成分、规格、门店价格、功效与宝宝需求匹配度。',
    retryBtn: '重试',
    mainRecBadge: '首选推荐',
    outOfStock: '已售罄',
    buyRecommended: '购买推荐商品',
    healthNoticeTitle: '医疗健康咨询提示',
    healthNoticeFallback:
      '如宝宝存在过敏、疾病、消化不适或特殊医疗状况，选购配方奶粉或用品前请先咨询儿科医生或专业医护人员。',
    keyDiffTitle: '简明对比与主要差异',
    aiPriceTitle: 'AI 总结与价格/规格',
    breakdownTitle: '各产品详细对比',
    compSpecsTitle: '成分 / 规格',
    prosTitle: '功效与优势',
    consTitle: '不足 / 局限性',
    suitabilityTitle: '需求匹配度',
    missingInfoTitle: '信息完整度说明',
    watchAdRecommendBtn: '看广告 · 解锁 1 次 AI',
    useOneTimeAiBtn: '使用 1 次 AI 功能 →',
    watchAdRetryBtn: '看 1 个广告并重试',
    watchAdReRunHint: '使用后将恢复初始状态。如需再次使用，请先完整观看 1 个不可跳过广告。',
    oneTimeAiReadyHint: '1 次 AI 功能已解锁！点击上方按钮立即分析。',
    needAdGateTitle: '观看 1 个广告视频解锁 1 次 AI 功能',
    needAdGateDesc: '点击下方按钮完整观看 1 个不可跳过广告，即可获取 1 次 AI 功能。',
  },
  en: {
    defaultHeadline: 'Product Comparison Results',
    standardSize: 'Standard',
    offlineErr: 'Device is currently offline. Check your internet connection and try again.',
    minTwoErr: 'Select at least 2 active in-stock products from this store for AI comparison.',
    aiHttpErr: 'AI service failed to respond (HTTP {{status}}). Please try again.',
    aiIncompleteErr: 'Incomplete AI comparison response. Please try again.',
    aiTimeoutErr: 'AI service request timed out. Please try again.',
    aiFailErr: 'Failed to run AI analysis.',
    backToCatalog: 'Back to Catalog',
    title: 'AI Recommendation & Comparison',
    subtitle: 'Comparing {{count}} selected products using store-verified data',
    rateBtn: 'Finish & Rate App',
    removeFromCompare: 'Remove from comparison',
    priorityTitle: 'What matters most to you?',
    prioritySubtitle: 'Choose priorities or describe your baby’s needs for a tailored AI recommendation.',
    customNeedPlaceholder: 'Example: 3-month-old with frequent gas, or sensitive rash-prone skin...',
    analyzingBtn: 'Analyzing...',
    recommendBtn: 'Recommend for Me →',
    loadingTitle: 'AI is objectively comparing your products...',
    loadingSubtitle: 'Reviewing ingredients, size, store price, benefits, and fit for your needs.',
    retryBtn: 'Try Again',
    mainRecBadge: 'Top Recommendation',
    outOfStock: 'Out of Stock',
    buyRecommended: 'Buy Recommended Product',
    healthNoticeTitle: 'Healthcare Consultation Notice',
    healthNoticeFallback:
      'For allergies, medical conditions, digestive complaints, or choosing infant formula for health reasons, please consult a pediatrician or healthcare professional first.',
    keyDiffTitle: 'Quick Summary & Key Differences',
    aiPriceTitle: 'AI Verdict & Price/Size',
    breakdownTitle: 'Detailed Per-Product Breakdown',
    compSpecsTitle: 'Ingredients / Specifications',
    prosTitle: 'Benefits & Strengths',
    consTitle: 'Drawbacks / Limitations',
    suitabilityTitle: 'Needs Fit',
    missingInfoTitle: 'Information Availability Notes',
    watchAdRecommendBtn: 'Watch Ad · 1x AI Feature',
    useOneTimeAiBtn: 'Use 1x AI Feature →',
    watchAdRetryBtn: 'Watch 1 Ad & Try Again',
    watchAdReRunHint:
      'After each use, access resets. Watch 1 unskippable video ad to unlock 1x AI usage again.',
    oneTimeAiReadyHint: '1x AI feature is unlocked! Tap the button above to analyze now.',
    needAdGateTitle: 'Watch 1 Video Ad to Use AI',
    needAdGateDesc:
      'Tap below to watch 1 unskippable video ad and unlock 1x AI usage.',
  },
  pt: {
    defaultHeadline: 'Resultado da Comparação',
    standardSize: 'Padrão',
    offlineErr: 'Dispositivo offline. Verifique sua conexão com a internet e tente novamente.',
    minTwoErr: 'Selecione pelo menos 2 produtos ativos com estoque nesta loja para comparar com IA.',
    aiHttpErr: 'Serviço de IA falhou ao responder (HTTP {{status}}). Tente novamente.',
    aiIncompleteErr: 'Resposta da comparação IA incompleta. Tente novamente.',
    aiTimeoutErr: 'Tempo limite excedido no serviço de IA. Tente novamente.',
    aiFailErr: 'Falha ao executar análise de IA.',
    backToCatalog: 'Voltar ao Catálogo',
    title: 'Recomendação e Comparação por IA',
    subtitle: 'Comparando {{count}} produtos selecionados com dados verificados da loja',
    rateBtn: 'Concluir e Avaliar',
    removeFromCompare: 'Remover da comparação',
    priorityTitle: 'O que é mais importante para você?',
    prioritySubtitle: 'Escolha prioridades ou descreva as necessidades do bebê para recomendação personalizada.',
    customNeedPlaceholder: 'Ex.: Bebê de 3 meses com gases frequentes, ou pele sensível...',
    analyzingBtn: 'Analisando...',
    recommendBtn: 'Recomendar para Mim →',
    loadingTitle: 'A IA está comparando os produtos objetivamente...',
    loadingSubtitle: 'Analisando composição, tamanho, preço da loja, benefícios e adequação.',
    retryBtn: 'Tentar Novamente',
    mainRecBadge: 'Recomendação Principal',
    outOfStock: 'Sem Estoque',
    buyRecommended: 'Comprar Produto Recomendado',
    healthNoticeTitle: 'Orientação de Profissional de Saúde',
    healthNoticeFallback:
      'Para alergias, doenças, queixas digestivas ou escolha de fórmula por motivos médicos, consulte primeiro um pediatra ou profissional de saúde.',
    keyDiffTitle: 'Comparação Rápida e Principais Diferenças',
    aiPriceTitle: 'Conclusão da IA e Preço/Tamanho',
    breakdownTitle: 'Detalhamento por Produto',
    compSpecsTitle: 'Composição / Especificações',
    prosTitle: 'Benefícios e Pontos Fortes',
    consTitle: 'Desvantagens / Limitações',
    suitabilityTitle: 'Adequação às Necessidades',
    missingInfoTitle: 'Notas de Disponibilidade de Dados',
    watchAdRecommendBtn: 'Ver Anúncio · 1x IA',
    useOneTimeAiBtn: 'Usar 1x Recurso IA →',
    watchAdRetryBtn: 'Ver 1 Anúncio e Tentar de Novo',
    watchAdReRunHint:
      'Após cada uso, o acesso reinicia. Assista 1 anúncio sem pular para liberar 1x IA novamente.',
    oneTimeAiReadyHint: '1x recurso de IA liberado! Toque acima para analisar agora.',
    needAdGateTitle: 'Assista 1 Anúncio em Vídeo para Usar a IA',
    needAdGateDesc:
      'Toque abaixo para assistir 1 vídeo completo sem pular e liberar 1x recurso de IA.',
  },
  ms: {
    defaultHeadline: 'Keputusan Perbandingan Produk',
    standardSize: 'Standard',
    offlineErr: 'Peranti sedang luar talian. Semak sambungan internet anda dan cuba lagi.',
    minTwoErr: 'Pilih sekurang-kurangnya 2 produk aktif dengan stok tersedia di kedai ini untuk perbandingan AI.',
    aiHttpErr: 'Perkhidmatan AI gagal memberi respons (HTTP {{status}}). Sila cuba lagi.',
    aiIncompleteErr: 'Respons perbandingan AI tidak lengkap. Sila cuba lagi.',
    aiTimeoutErr: 'Permintaan ke perkhidmatan AI melebihi had masa. Sila cuba lagi.',
    aiFailErr: 'Gagal menjalankan analisis AI.',
    backToCatalog: 'Kembali ke Katalog',
    title: 'Cadangan & Perbandingan AI',
    subtitle: 'Membandingkan {{count}} produk pilihan berdasarkan data disahkan kedai',
    rateBtn: 'Selesai & Beri Penilaian',
    removeFromCompare: 'Buang daripada perbandingan',
    priorityTitle: 'Apakah yang paling penting untuk anda?',
    prioritySubtitle: 'Pilih keutamaan atau tulis keadaan bayi supaya AI memberi cadangan paling sesuai.',
    customNeedPlaceholder: 'Contoh: Bayi usia 3 bulan kerap kembung, atau kulit mudah ruam...',
    analyzingBtn: 'Menganalisis...',
    recommendBtn: 'Cadangkan untuk Saya →',
    loadingTitle: 'AI sedang membandingkan produk secara objektif...',
    loadingSubtitle: 'Meneliti komposisi, saiz, harga kedai, manfaat dan kesesuaian keperluan anda.',
    retryBtn: 'Cuba Lagi',
    mainRecBadge: 'Cadangan Utama',
    outOfStock: 'Stok Habis',
    buyRecommended: 'Beli Produk Disyorkan',
    healthNoticeTitle: 'Rundingan Pegawai Kesihatan',
    healthNoticeFallback:
      'Untuk alahan, penyakit, aduan pencernaan, atau pemilihan susu bayi atas faktor perubatan, sila rujuk doktor kanak-kanak atau pegawai kesihatan terlebih dahulu.',
    keyDiffTitle: 'Perbandingan Ringkas & Perbezaan Utama',
    aiPriceTitle: 'Kesimpulan AI & Harga/Saiz',
    breakdownTitle: 'Perincian Perbandingan Setiap Produk',
    compSpecsTitle: 'Komposisi / Spesifikasi',
    prosTitle: 'Manfaat & Kelebihan',
    consTitle: 'Kekurangan / Had',
    suitabilityTitle: 'Kesesuaian Keperluan',
    missingInfoTitle: 'Nota Ketersediaan Maklumat',
    watchAdRecommendBtn: 'Tonton Iklan · 1x Ciri AI',
    useOneTimeAiBtn: 'Gunakan 1x Ciri AI →',
    watchAdRetryBtn: 'Tonton 1 Iklan & Cuba Lagi',
    watchAdReRunHint:
      'Selepas digunakan, tetapan kembali seperti asal. Tonton 1 iklan video tanpa langkau untuk buka 1x ciri AI lagi.',
    oneTimeAiReadyHint: '1x ciri AI telah dibuka! Tekan butang di atas untuk analisis sekarang.',
    needAdGateTitle: 'Tonton 1 Iklan Video untuk Guna Ciri AI',
    needAdGateDesc:
      'Tekan di bawah untuk tonton 1 iklan video tanpa langkau dan buka akses 1x ciri AI.',
  },
};

interface ComparisonResultViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isTrialMode?: boolean;
  selectedProducts: ProductRecord[];
  hasVideoAds?: boolean;
  aiRewardUnlocked?: boolean;
  aiRunGrantNonce?: number;
  onRequestAiWithAd?: () => void;
  onBackToCatalog: () => void;
  onRemoveProduct: (product: ProductRecord) => void;
  onBuyProduct?: (product: ProductRecord) => void;
  onOpenRating: () => void;
}

function normalizeComparisonResult(raw: any): AIComparisonResult {
  const breakdownsRaw = Array.isArray(raw?.productBreakdowns) ? raw.productBreakdowns : [];
  return {
    summaryHeadline: String(raw?.summaryHeadline || 'Hasil Perbandingan Produk'),
    recommendedProductId: Number(raw?.recommendedProductId) || 0,
    recommendedProductName: String(raw?.recommendedProductName || ''),
    recommendationReason: String(raw?.recommendationReason || ''),
    keyDifferences: Array.isArray(raw?.keyDifferences) ? raw.keyDifferences.map(String) : [],
    sizeAndPriceComparison: String(raw?.sizeAndPriceComparison || ''),
    productBreakdowns: breakdownsRaw.map((b: any) => ({
      productId: Number(b?.productId) || 0,
      productName: String(b?.productName || ''),
      brand: String(b?.brand || ''),
      storePrice: Number(b?.storePrice) || 0,
      sizeVolume: String(b?.sizeVolume || 'Standar'),
      compositionOrSpecs: String(b?.compositionOrSpecs || ''),
      pros: Array.isArray(b?.pros) ? b.pros.map(String) : [],
      consOrLimitations: Array.isArray(b?.consOrLimitations) ? b.consOrLimitations.map(String) : [],
      suitabilityScoreNote: String(b?.suitabilityScoreNote || ''),
    })),
    missingDataNotes: Array.isArray(raw?.missingDataNotes) ? raw.missingDataNotes.map(String) : [],
    medicalConsultNotice: String(raw?.medicalConsultNotice || ''),
    requiresHealthcareConsultation: Boolean(raw?.requiresHealthcareConsultation),
  };
}

export const ComparisonResultView: React.FC<ComparisonResultViewProps> = ({
  store,
  sessionId,
  isTrialMode = false,
  selectedProducts,
  hasVideoAds = false,
  aiRewardUnlocked = false,
  aiRunGrantNonce = 0,
  onRequestAiWithAd,
  onBackToCatalog,
  onRemoveProduct,
  onBuyProduct,
  onOpenRating,
}) => {
  const { language, getPriorityLabel, tr } = useI18n();
  const copy = COMPARE_COPY[language] || COMPARE_COPY.id;
  const trialBadgeEnabled = Boolean(isTrialMode || store.isTrial);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [customNeed, setCustomNeed] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<AIComparisonResult | null>(null);
  const hasTriggeredInitial = useRef(false);
  const lastExecutedGrantNonceRef = useRef(0);
  const runAIComparisonRef = useRef<
    (prioritiesOverride?: string[], needOverride?: string) => Promise<void>
  >(async () => {});

  const runAIComparison = async (prioritiesOverride?: string[], needOverride?: string) => {
    if (selectedProducts.length < 2) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setResult(null);
      setErrorMsg(copy.offlineErr);
      return;
    }
    const compactInStockProducts = dataRepository.prepareComparisonProductsForAI(
      store.id,
      selectedProducts
    );
    if (compactInStockProducts.length < 2) {
      setResult(null);
      setErrorMsg(copy.minTwoErr);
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
      const rawText = (await res.text()).trim();
      const looksLikeHtml = /^</.test(rawText);
      let data: any = null;
      if (rawText && !looksLikeHtml) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = null;
        }
      }
      if (!res.ok) {
        throw new Error(
          data?.error ? tr(data.error) : copy.aiHttpErr.replace('{{status}}', String(res.status))
        );
      }
      if (!data?.comparison) {
        throw new Error(copy.aiIncompleteErr);
      }
      const normalizedComparison = normalizeComparisonResult(data.comparison);
      setResult(normalizedComparison);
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
          ? copy.aiTimeoutErr
          : err?.message
            ? tr(err.message)
            : copy.aiFailErr;
      setErrorMsg(msg);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  runAIComparisonRef.current = runAIComparison;

  useEffect(() => {
    if (selectedProducts.length < 2) return;
    if (!hasVideoAds) {
      if (!hasTriggeredInitial.current) {
        hasTriggeredInitial.current = true;
        void runAIComparisonRef.current();
      }
      return;
    }
    if (aiRunGrantNonce > 0 && lastExecutedGrantNonceRef.current !== aiRunGrantNonce) {
      lastExecutedGrantNonceRef.current = aiRunGrantNonce;
      void runAIComparisonRef.current();
    }
  }, [aiRunGrantNonce, hasVideoAds, selectedProducts.length]);

  const handleActionTriggerAI = () => {
    if (loading || selectedProducts.length < 2) return;
    if (hasVideoAds && onRequestAiWithAd) {
      onRequestAiWithAd();
      return;
    }
    void runAIComparison();
  };

  const togglePriority = (label: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const recommendedProduct = selectedProducts.find((p) => p.id === result?.recommendedProductId);

  return (
    <main className="w-full max-w-6xl 2xl:max-w-[1520px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 pt-5 sm:pt-8 pb-12 space-y-6">
      {/* Header Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pastel-enter">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[46px] sm:min-h-[48px] px-4 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(148,163,184,0.16)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            {copy.backToCatalog}
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B]">
              {copy.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {copy.subtitle.replace('{{count}}', String(selectedProducts.length))}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRating}
          className="min-h-[46px] sm:min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(251,191,36,0.22)] btn-pastel-spring"
        >
          <Star className="w-4 h-4 text-[#B45309] fill-[#F59E0B]" />
          {copy.rateBtn}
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
              <p className="text-xs text-[#475569] break-words leading-snug">
                {product.brand} · {product.sizeVolume}
              </p>
              <h2 className="font-display font-bold text-[#1E293B] text-sm sm:text-base leading-snug break-words mt-0.5">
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
                  {copy.removeFromCompare}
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
            {copy.priorityTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#475569]">{copy.prioritySubtitle}</p>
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
                <span>{getPriorityLabel(chip.id, chip.label)}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={customNeed}
            onChange={(e) => setCustomNeed(e.target.value)}
            placeholder={copy.customNeedPlaceholder}
            className="flex-1 min-h-[48px] px-5 py-2.5 rounded-full bg-[#F8FAFC] border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-sm text-[#1E293B] placeholder:text-slate-400"
          />
          <button
            type="button"
            disabled={loading || selectedProducts.length < 2}
            onClick={handleActionTriggerAI}
            className={`min-h-[48px] px-6 py-3 rounded-full hover:brightness-[1.03] disabled:opacity-60 border text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 btn-pastel-spring ${
              hasVideoAds && aiRewardUnlocked
                ? 'bg-gradient-to-r from-[#D1FAE5] via-[#A7F3D0] to-[#FEF08A] border-[#34D399] shadow-[0_8px_20px_rgba(16,185,129,0.25)]'
                : hasVideoAds
                  ? 'bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] border-[#FCD34D] shadow-[0_8px_20px_rgba(251,191,36,0.24)]'
                  : 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-[#7DD3FC] shadow-[0_8px_20px_rgba(56,189,248,0.22)]'
            }`}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {copy.analyzingBtn}
              </>
            ) : hasVideoAds && !aiRewardUnlocked ? (
              <>
                <Film className="w-4 h-4 shrink-0" />
                {copy.watchAdRecommendBtn}
              </>
            ) : hasVideoAds && aiRewardUnlocked ? (
              <>
                <Sparkles className="w-4 h-4 shrink-0" />
                {copy.useOneTimeAiBtn}
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                {copy.recommendBtn}
              </>
            )}
          </button>
        </div>

        {hasVideoAds && (
          <p className="text-xs text-[#475569] font-medium pl-1">
            {aiRewardUnlocked ? copy.oneTimeAiReadyHint : copy.watchAdReRunHint}
          </p>
        )}
      </section>

      {/* AI Output State */}
      {loading && (
        <section className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-3 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
          <Loader2 className="w-10 h-10 text-[#0284C7] animate-spin mx-auto" />
          <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
            {copy.loadingTitle}
          </h3>
          <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.loadingSubtitle}</p>
        </section>
      )}

      {!loading && !result && !errorMsg && hasVideoAds && aiRunGrantNonce === 0 && (
        <section className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] flex items-center justify-center mx-auto">
            {aiRewardUnlocked ? (
              <Sparkles className="w-7 h-7 text-[#B45309]" />
            ) : (
              <Film className="w-7 h-7 text-[#B45309]" />
            )}
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
              {copy.needAdGateTitle}
            </h3>
            <p className="text-sm text-[#475569]">{copy.needAdGateDesc}</p>
          </div>
          <button
            type="button"
            onClick={handleActionTriggerAI}
            className="min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(251,191,36,0.24)] btn-pastel-spring"
          >
            {aiRewardUnlocked ? (
              <>
                <Sparkles className="w-4 h-4" />
                {copy.useOneTimeAiBtn}
              </>
            ) : (
              <>
                <Film className="w-4 h-4" />
                {copy.watchAdRecommendBtn}
              </>
            )}
          </button>
        </section>
      )}

      {errorMsg && !loading && (
        <section className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-rose-800 space-y-3 shadow-xs">
          <p className="font-semibold text-sm">{errorMsg}</p>
          <button
            type="button"
            onClick={handleActionTriggerAI}
            className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
          >
            {hasVideoAds && !aiRewardUnlocked ? (
              <>
                <Film className="w-4 h-4" />
                {copy.watchAdRetryBtn}
              </>
            ) : (
              copy.retryBtn
            )}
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
                <span>{copy.mainRecBadge}</span>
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
                    {recommendedProduct.stockQty <= 0 ? copy.outOfStock : copy.buyRecommended}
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
                <p className="font-bold mb-1">{copy.healthNoticeTitle}</p>
                <p>{result.medicalConsultNotice || copy.healthNoticeFallback}</p>
              </div>
            </section>
          )}

          {/* Key Differences & Kesimpulan AI Side-by-Side */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white/95 rounded-3xl border border-sky-200 p-6 shadow-[0_14px_34px_rgba(148,163,184,0.15)]">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B] mb-3">
                {copy.keyDiffTitle}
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
                {copy.aiPriceTitle}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {result.sizeAndPriceComparison}
              </p>
            </div>
          </section>

          {/* Structured Side-by-Side Comparison Breakdown */}
          <section className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="px-6 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200 text-[#1E293B]">
              <h3 className="font-display text-lg font-extrabold">{copy.breakdownTitle}</h3>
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
                      <p className="font-semibold text-[#1E293B] mb-1">{copy.compSpecsTitle}</p>
                      <p className="text-[#475569] leading-relaxed">{item.compositionOrSpecs}</p>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-emerald-700 mb-1">{copy.prosTitle}</p>
                      <ul className="space-y-1 text-[#475569] list-disc pl-4">
                        {item.pros.map((pro, i) => (
                          <li key={i}>{pro}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-sm">
                      <p className="font-semibold text-[#1E293B] mb-1">{copy.consTitle}</p>
                      <ul className="space-y-1 text-[#475569] list-disc pl-4">
                        {item.consOrLimitations.map((con, i) => (
                          <li key={i}>{con}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-sky-100 text-sm">
                      <p className="font-semibold text-[#1E293B] mb-1">{copy.suitabilityTitle}</p>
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
                <p className="font-semibold text-[#1E293B] mb-1">{copy.missingInfoTitle}</p>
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
