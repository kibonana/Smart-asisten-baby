import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Film,
  Home,
  Info,
  PackageCheck,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, formatRupiah } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository, extractBrandsFromProducts } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import { isTrialStore, subscribeStoreReviewsInFirestore } from '../services/firestoreSync';
import { STORE_SYNC_WINDOW_EVENT, type StoreSyncEvent } from '../utils/storeSync';
import type {
  CategorySlug,
  PriceTier,
  ProductRecord,
  ProductReviewRecord,
  StoreCategoryRecord,
  StorePublicInfo,
} from '../types';
import type { BerandaFeatureIntent } from './LandingView';
import { CategoryIconBadge, CatalogCardDecorations, TierBadgeIcon } from './MockupIcons';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

interface ConsumerCatalogViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isBarcodeConsumerMode?: boolean;
  isTrialMode?: boolean;
  initialIntent?: BerandaFeatureIntent | null;
  onClearIntent?: () => void;
  selectedProducts: ProductRecord[];
  cartCount: number;
  hasVideoAds?: boolean;
  aiRewardUnlocked?: boolean;
  onToggleSelectProduct: (product: ProductRecord) => void;
  onResetSelection: () => void;
  onStartAIComparison: () => void;
  onBuyProduct: (product: ProductRecord) => void;
  onOpenCheckout: () => void;
  onOpenRating: () => void;
  onBackHome: () => void;
}

const CATALOG_COPY: Record<
  AppLanguage,
  {
    tierMeta: Record<PriceTier, { shortLabel: string; subtitle: string }>;
    tierNames: { ALL: string; GOLD: string; PLATINUM: string; PREMIUM: string };
    discountPct: string;
    saveAmount: string;
    loadFail: string;
    reviewSaved: string;
    reviewSaveFail: string;
    otherBrand: string;
    outOfStock: string;
    stockCount: string;
    defaultDesc: string;
    viewInfoBtn: string;
    selectedForCompare: string;
    maxThreeProducts: string;
    selectToCompare: string;
    buyBtn: string;
    allCategoriesBtn: string;
    homeBtn: string;
    searchHeadingPrefix: string;
    catalogHeading: string;
    showingBrand: string;
    categorySubtitle: string;
    defaultSubtitle: string;
    searchPlaceholder: string;
    searchAria: string;
    searchBtn: string;
    cartSummaryBtn: string;
    rateBtn: string;
    intentCompare: string;
    intentRecommend: string;
    intentInfo: string;
    intentSearch: string;
    closeGuideAria: string;
    catListAria: string;
    noCategoryTitle: string;
    noCategoryDesc: string;
    backHomeBtn: string;
    catCountProducts: string;
    viewCatalog: string;
    openCategoryBtn: string;
    brandListHeading: string;
    brandListDesc: string;
    brandCountSummary: string;
    allBrandsBtn: string;
    aiTierTitle: string;
    aiTierDesc: string;
    notFoundTitle: string;
    notFoundDesc: string;
    seeAllCatBtn: string;
    noFilterMatchTitle: string;
    showAllCategoryProducts: string;
    backToListAria: string;
    backShort: string;
    closeDetailAria: string;
    availableStock: string;
    variantLabel: string;
    standardVal: string;
    sizeLabel: string;
    notAvailableYet: string;
    ageLabel: string;
    seePackage: string;
    tierLabel: string;
    storePriceTag: string;
    specsTitle: string;
    compositionLabel: string;
    specsLabel: string;
    infoNotAvailable: string;
    benefitsTitle: string;
    benefitsLabel: string;
    usageLabel: string;
    reviewsTitle: string;
    reviewsAvg: string;
    reviewsEmpty: string;
    rateProductLabel: string;
    giveStarsAria: string;
    reviewAuthorPh: string;
    reviewCommentPh: string;
    reviewStoredSafe: string;
    savingReview: string;
    submitReviewBtn: string;
    sourcePrefix: string;
    verifiedStoreFallback: string;
    removeFromCompare: string;
    selectToCompareModal: string;
    buyNowBtn: string;
    compareSelectedCount: string;
    resetBtn: string;
    selectMin2: string;
    compareWithAi: string;
    watchAdForAi: string;
    useOneTimeAi: string;
    watchAdAiHint: string;
    oneTimeAiReadyHint: string;
  }
> = {
  id: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Paling Murah)', subtitle: 'Kelompok harga ekonomis dibanding kompetitor di kategori ini' },
      PLATINUM: { shortLabel: 'Platinum (Menengah)', subtitle: 'Kelompok harga menengah dibanding kompetitor di kategori ini' },
      PREMIUM: { shortLabel: 'Premium (Tertinggi)', subtitle: 'Kelompok harga tertinggi dibanding kompetitor di kategori ini' },
    },
    tierNames: { ALL: 'Semua', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: 'Diskon {{pct}}%',
    saveAmount: 'Hemat {{amt}}',
    loadFail: 'Gagal memuat produk dari penyimpanan perangkat.',
    reviewSaved: 'Ulasan Anda berhasil disimpan untuk produk ini.',
    reviewSaveFail: 'Gagal menyimpan ulasan produk.',
    otherBrand: 'Lainnya',
    outOfStock: 'Stok Habis',
    stockCount: 'Stok {{qty}}',
    defaultDesc: 'Informasi lengkap & komposisi tersedia di detail produk.',
    viewInfoBtn: 'Lihat Informasi & Komposisi',
    selectedForCompare: 'Dipilih untuk Dibandingkan',
    maxThreeProducts: 'Maksimal 3 Produk',
    selectToCompare: 'Pilih untuk Dibandingkan',
    buyBtn: 'Beli',
    allCategoriesBtn: 'Semua Kategori',
    homeBtn: 'Beranda',
    searchHeadingPrefix: 'Hasil Pencarian:',
    catalogHeading: 'Katalog Produk Bayi & Ibu',
    showingBrand: 'Menampilkan brand {{brand}}',
    categorySubtitle: 'Pilih brand atau lihat produk dari harga ekonomis hingga premium',
    defaultSubtitle: 'Pilih kategori produk atau cari merek favorit Anda',
    searchPlaceholder: 'Cari susu, popok, botol, merek...',
    searchAria: 'Cari produk bayi',
    searchBtn: 'Cari',
    cartSummaryBtn: 'Rincian Belanja ({{count}})',
    rateBtn: 'Beri Penilaian',
    intentCompare: 'Mode Bandingkan Produk: Pilih kategori di bawah, lalu centang 2–3 produk untuk dibandingkan otomatis oleh AI.',
    intentRecommend: 'Mode Rekomendasi AI: Buka kategori produk untuk melihat pilihan Gold (Ekonomis), Platinum, hingga Premium, lalu jalankan perbandingan AI.',
    intentInfo: 'Mode Informasi Lengkap: Pilih kategori atau cari produk, lalu ketuk tombol "Informasi & Komposisi" untuk melihat detail bahan dan anjuran usia.',
    intentSearch: 'Mode Pencarian AI: Ketik nama produk, keluhan/kebutuhan bayi, atau merek di kolom pencarian di atas untuk menemukan produk paling tepat.',
    closeGuideAria: 'Tutup panduan',
    catListAria: 'Daftar Kategori Produk',
    noCategoryTitle: 'Belum Ada Kategori Produk Tersedia',
    noCategoryDesc: 'Saat ini belum ada produk dengan stok tersedia di katalog toko. Silakan kembali ke Beranda atau hubungi pegawai toko.',
    backHomeBtn: 'Kembali ke Beranda',
    catCountProducts: '{{count}} Produk',
    viewCatalog: 'Lihat Katalog',
    openCategoryBtn: 'Buka Kategori →',
    brandListHeading: 'Daftar Brand di {{cat}}',
    brandListDesc: 'Ketuk nama brand di bawah untuk melihat produk dari merek pilihan Anda.',
    brandCountSummary: '{{brands}} Brand · {{products}} Produk',
    allBrandsBtn: 'Semua Brand',
    aiTierTitle: 'Kelompok Harga AI:',
    aiTierDesc: 'Pengelompokan Gold, Platinum, dan Premium membantu Anda membandingkan kelas harga produk secara cepat sesuai anggaran keluarga.',
    notFoundTitle: 'Produk tidak ditemukan',
    notFoundDesc: 'Coba gunakan kata kunci lain atau pilih salah satu kategori produk yang tersedia.',
    seeAllCatBtn: 'Lihat Semua Kategori',
    noFilterMatchTitle: 'Tidak ada produk pada filter ini',
    showAllCategoryProducts: 'Tampilkan Semua Produk Kategori Ini',
    backToListAria: 'Kembali ke daftar produk',
    backShort: 'Kembali',
    closeDetailAria: 'Tutup detail produk',
    availableStock: 'Tersedia ({{qty}} di toko)',
    variantLabel: 'Varian',
    standardVal: 'Standar',
    sizeLabel: 'Ukuran / Isi',
    notAvailableYet: 'Belum tersedia',
    ageLabel: 'Rekomendasi Usia Pakai',
    seePackage: 'Lihat petunjuk kemasan',
    tierLabel: 'Kelompok Harga',
    storePriceTag: 'Harga Toko',
    specsTitle: 'Bahan-Bahan & Spesifikasi',
    compositionLabel: 'Komposisi / Bahan:',
    specsLabel: 'Spesifikasi:',
    infoNotAvailable: 'Informasi belum tersedia',
    benefitsTitle: 'Manfaat & Petunjuk Penggunaan',
    benefitsLabel: 'Manfaat:',
    usageLabel: 'Cara Pakai:',
    reviewsTitle: 'Ulasan Konsumen',
    reviewsAvg: 'Rata-rata {{avg}} / 5 dari {{total}} ulasan produk di toko ini',
    reviewsEmpty: 'Belum ada ulasan untuk produk ini. Jadilah yang pertama memberi ulasan.',
    rateProductLabel: 'Beri Rating Produk:',
    giveStarsAria: 'Beri {{stars}} bintang',
    reviewAuthorPh: 'Nama Anda (opsional)',
    reviewCommentPh: 'Tulis pengalaman/ulasan produk...',
    reviewStoredSafe: 'Tersimpan aman untuk toko ini',
    savingReview: 'Menyimpan...',
    submitReviewBtn: 'Kirim Ulasan',
    sourcePrefix: 'Sumber informasi:',
    verifiedStoreFallback: 'Data terverifikasi toko',
    removeFromCompare: 'Hapus dari Perbandingan',
    selectToCompareModal: 'Pilih untuk Bandingkan',
    buyNowBtn: 'Beli Sekarang',
    compareSelectedCount: '{{count}}/3 produk dipilih untuk dibandingkan',
    resetBtn: 'Reset',
    selectMin2: 'Pilih Min. 2 Produk',
    compareWithAi: 'BANDINGKAN DENGAN AI',
    watchAdForAi: 'TONTON IKLAN · 1X FITUR AI',
    useOneTimeAi: 'GUNAKAN 1X FITUR AI',
    watchAdAiHint: 'Tonton 1 video iklan (tanpa skip) untuk membuka 1x Fitur AI',
    oneTimeAiReadyHint: '1x Fitur AI sudah terbuka · klik tombol untuk memakai sekarang',
  },
  zh: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold（最经济实惠）', subtitle: '同分类中更具性价比的经济价位系列' },
      PLATINUM: { shortLabel: 'Platinum（中端优选）', subtitle: '同分类中均衡性能的中端价位系列' },
      PREMIUM: { shortLabel: 'Premium（高端旗舰）', subtitle: '同分类中配置完善的高端价位系列' },
    },
    tierNames: { ALL: '全部', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}折',
    saveAmount: '省 {{amt}}',
    loadFail: '从设备存储加载商品失败。',
    reviewSaved: '您的商品评价已成功保存。',
    reviewSaveFail: '保存商品评价失败。',
    otherBrand: '其他',
    outOfStock: '已售罄',
    stockCount: '库存 {{qty}}',
    defaultDesc: '完整成分与规格请查看商品详情。',
    viewInfoBtn: '查看成分与详情',
    selectedForCompare: '已选入对比',
    maxThreeProducts: '最多选 3 件',
    selectToCompare: '选择加入对比',
    buyBtn: '购买',
    allCategoriesBtn: '全部分类',
    homeBtn: '首页',
    searchHeadingPrefix: '搜索结果：',
    catalogHeading: '母婴商品目录',
    showingBrand: '正在筛选品牌：{{brand}}',
    categorySubtitle: '按品牌或从经济到高端价位挑选合适商品',
    defaultSubtitle: '选择商品分类或搜索您喜爱的品牌',
    searchPlaceholder: '搜索奶粉、纸尿裤、奶瓶、品牌...',
    searchAria: '搜索母婴商品',
    searchBtn: '搜索',
    cartSummaryBtn: '购物清单 ({{count}})',
    rateBtn: '去评分',
    intentCompare: '商品对比模式：请先选择下方分类，再勾选 2–3 件商品让 AI 自动对比。',
    intentRecommend: 'AI 推荐模式：打开分类查看 Gold、Platinum 至 Premium 价位后运行 AI 对比。',
    intentInfo: '详尽信息模式：打开分类或搜索商品，点击“查看成分与详情”了解配方与适龄提示。',
    intentSearch: 'AI 搜索模式：在上方输入商品名、宝宝症状或品牌，快速精准匹配。',
    closeGuideAria: '关闭提示',
    catListAria: '商品分类列表',
    noCategoryTitle: '暂无可用商品分类',
    noCategoryDesc: '当前门店暂无现货商品。请返回首页或联系门店工作人员。',
    backHomeBtn: '返回首页',
    catCountProducts: '{{count}} 件商品',
    viewCatalog: '浏览目录',
    openCategoryBtn: '进入分类 →',
    brandListHeading: '{{cat}} 品牌列表',
    brandListDesc: '轻触下方品牌名称筛选对应商品。',
    brandCountSummary: '{{brands}} 个品牌 · {{products}} 件商品',
    allBrandsBtn: '全部品牌',
    aiTierTitle: 'AI 价格分档：',
    aiTierDesc: 'Gold、Platinum 与 Premium 分档帮助您按家庭预算快速对比商品价位。',
    notFoundTitle: '未找到相关商品',
    notFoundDesc: '请尝试其他关键词或选择下方商品分类。',
    seeAllCatBtn: '查看全部分类',
    noFilterMatchTitle: '该筛选条件下暂无商品',
    showAllCategoryProducts: '显示本分类全部商品',
    backToListAria: '返回商品列表',
    backShort: '返回',
    closeDetailAria: '关闭商品详情',
    availableStock: '有现货（门店剩余 {{qty}}）',
    variantLabel: '款式',
    standardVal: '标准',
    sizeLabel: '规格 / 容量',
    notAvailableYet: '暂无信息',
    ageLabel: '适用年龄建议',
    seePackage: '请见包装说明',
    tierLabel: '价格档位',
    storePriceTag: '门店价格',
    specsTitle: '成分与规格参数',
    compositionLabel: '成分 / 材质：',
    specsLabel: '规格说明：',
    infoNotAvailable: '暂无相关信息',
    benefitsTitle: '功效与使用指南',
    benefitsLabel: '主要功效：',
    usageLabel: '使用方法：',
    reviewsTitle: '顾客评价',
    reviewsAvg: '本店该商品评分 {{avg}} / 5（共 {{total}} 条评价）',
    reviewsEmpty: '该商品暂无评价，欢迎留下第一条使用体验。',
    rateProductLabel: '商品评分：',
    giveStarsAria: '给 {{stars}} 星',
    reviewAuthorPh: '您的姓名（选填）',
    reviewCommentPh: '分享您的购买与使用体验...',
    reviewStoredSafe: '已安全保存至本店',
    savingReview: '保存中...',
    submitReviewBtn: '提交评价',
    sourcePrefix: '信息来源：',
    verifiedStoreFallback: '门店已验证数据',
    removeFromCompare: '移出对比',
    selectToCompareModal: '加入对比',
    buyNowBtn: '立即购买',
    compareSelectedCount: '已选择 {{count}}/3 件商品进行对比',
    resetBtn: '重置',
    selectMin2: '请至少选 2 件',
    compareWithAi: '使用 AI 对比',
    watchAdForAi: '看广告 · 解锁 1 次 AI',
    useOneTimeAi: '使用 1 次 AI 功能',
    watchAdAiHint: '完整观看 1 个不可跳过广告即可解锁 1 次 AI 功能',
    oneTimeAiReadyHint: '1 次 AI 功能已解锁，点击按钮立即使用',
  },
  en: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Best Value)', subtitle: 'Budget-friendly tier compared with category peers' },
      PLATINUM: { shortLabel: 'Platinum (Mid-Range)', subtitle: 'Mid-tier pricing compared with category peers' },
      PREMIUM: { shortLabel: 'Premium (Top Tier)', subtitle: 'Top-tier range compared with category peers' },
    },
    tierNames: { ALL: 'All', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}% OFF',
    saveAmount: 'Save {{amt}}',
    loadFail: 'Failed to load products from device storage.',
    reviewSaved: 'Your review has been saved for this product.',
    reviewSaveFail: 'Failed to save product review.',
    otherBrand: 'Other',
    outOfStock: 'Out of Stock',
    stockCount: 'Stock {{qty}}',
    defaultDesc: 'Full details & ingredients are available inside product details.',
    viewInfoBtn: 'View Details & Ingredients',
    selectedForCompare: 'Selected for Comparison',
    maxThreeProducts: 'Max 3 Products',
    selectToCompare: 'Select to Compare',
    buyBtn: 'Buy',
    allCategoriesBtn: 'All Categories',
    homeBtn: 'Home',
    searchHeadingPrefix: 'Search Results:',
    catalogHeading: 'Baby & Mom Product Catalog',
    showingBrand: 'Showing brand {{brand}}',
    categorySubtitle: 'Choose a brand or browse from budget-friendly to premium tiers',
    defaultSubtitle: 'Pick a product category or search your favorite brand',
    searchPlaceholder: 'Search formula, diapers, bottles, brands...',
    searchAria: 'Search baby products',
    searchBtn: 'Search',
    cartSummaryBtn: 'Order Summary ({{count}})',
    rateBtn: 'Rate App',
    intentCompare: 'Compare Mode: Pick a category below, then check 2–3 products for automatic AI comparison.',
    intentRecommend: 'AI Recommendation Mode: Open a category to explore Gold, Platinum & Premium tiers, then compare with AI.',
    intentInfo: 'Full Info Mode: Open a category or search products, then tap "View Details & Ingredients" for specs & age tips.',
    intentSearch: 'AI Search Mode: Type a product name, baby concern, or brand above to find the best match.',
    closeGuideAria: 'Close guide',
    catListAria: 'Product Categories',
    noCategoryTitle: 'No Product Categories Available Yet',
    noCategoryDesc: 'There are currently no in-stock products in this store catalog. Return Home or ask store staff.',
    backHomeBtn: 'Back to Home',
    catCountProducts: '{{count}} Products',
    viewCatalog: 'View Catalog',
    openCategoryBtn: 'Open Category →',
    brandListHeading: 'Brands in {{cat}}',
    brandListDesc: 'Tap any brand below to filter products from your preferred maker.',
    brandCountSummary: '{{brands}} Brands · {{products}} Products',
    allBrandsBtn: 'All Brands',
    aiTierTitle: 'AI Price Tiers:',
    aiTierDesc: 'Gold, Platinum, and Premium tiers help you quickly compare options against your family budget.',
    notFoundTitle: 'No products found',
    notFoundDesc: 'Try another keyword or choose one of the available categories.',
    seeAllCatBtn: 'See All Categories',
    noFilterMatchTitle: 'No products match this filter',
    showAllCategoryProducts: 'Show All Products in This Category',
    backToListAria: 'Back to product list',
    backShort: 'Back',
    closeDetailAria: 'Close product details',
    availableStock: 'In Stock ({{qty}} at store)',
    variantLabel: 'Variant',
    standardVal: 'Standard',
    sizeLabel: 'Size / Volume',
    notAvailableYet: 'Not available yet',
    ageLabel: 'Recommended Age',
    seePackage: 'See packaging instructions',
    tierLabel: 'Price Tier',
    storePriceTag: 'Store Price',
    specsTitle: 'Ingredients & Specifications',
    compositionLabel: 'Composition / Ingredients:',
    specsLabel: 'Specifications:',
    infoNotAvailable: 'Information not available',
    benefitsTitle: 'Benefits & Usage Guide',
    benefitsLabel: 'Benefits:',
    usageLabel: 'How to Use:',
    reviewsTitle: 'Customer Reviews',
    reviewsAvg: 'Average {{avg}} / 5 from {{total}} reviews in this store',
    reviewsEmpty: 'No reviews yet for this product. Be the first to review.',
    rateProductLabel: 'Rate Product:',
    giveStarsAria: 'Give {{stars}} stars',
    reviewAuthorPh: 'Your name (optional)',
    reviewCommentPh: 'Write your experience with this product...',
    reviewStoredSafe: 'Saved securely for this store',
    savingReview: 'Saving...',
    submitReviewBtn: 'Submit Review',
    sourcePrefix: 'Source:',
    verifiedStoreFallback: 'Store-verified data',
    removeFromCompare: 'Remove from Comparison',
    selectToCompareModal: 'Select to Compare',
    buyNowBtn: 'Buy Now',
    compareSelectedCount: '{{count}}/3 products selected to compare',
    resetBtn: 'Reset',
    selectMin2: 'Select Min. 2 Products',
    compareWithAi: 'COMPARE WITH AI',
    watchAdForAi: 'WATCH AD · 1X AI FEATURE',
    useOneTimeAi: 'USE 1X AI FEATURE',
    watchAdAiHint: 'Watch 1 unskippable video ad to unlock 1x AI usage',
    oneTimeAiReadyHint: '1x AI feature is unlocked · tap button to run now',
  },
  pt: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Mais Econômico)', subtitle: 'Faixa mais econômica da categoria' },
      PLATINUM: { shortLabel: 'Platinum (Intermediário)', subtitle: 'Faixa intermediária da categoria' },
      PREMIUM: { shortLabel: 'Premium (Topo de Linha)', subtitle: 'Faixa premium da categoria' },
    },
    tierNames: { ALL: 'Todos', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}% OFF',
    saveAmount: 'Economize {{amt}}',
    loadFail: 'Falha ao carregar produtos do armazenamento.',
    reviewSaved: 'Sua avaliação foi salva para este produto.',
    reviewSaveFail: 'Falha ao salvar avaliação.',
    otherBrand: 'Outros',
    outOfStock: 'Sem Estoque',
    stockCount: 'Estoque {{qty}}',
    defaultDesc: 'Informações completas e composição nos detalhes do produto.',
    viewInfoBtn: 'Ver Informações e Composição',
    selectedForCompare: 'Selecionado para Comparar',
    maxThreeProducts: 'Máximo 3 Produtos',
    selectToCompare: 'Selecionar para Comparar',
    buyBtn: 'Comprar',
    allCategoriesBtn: 'Todas as Categorias',
    homeBtn: 'Início',
    searchHeadingPrefix: 'Resultados:',
    catalogHeading: 'Catálogo Bebê & Mamãe',
    showingBrand: 'Exibindo marca {{brand}}',
    categorySubtitle: 'Escolha uma marca ou navegue do econômico ao premium',
    defaultSubtitle: 'Escolha uma categoria ou pesquise sua marca favorita',
    searchPlaceholder: 'Buscar fórmula, fraldas, mamadeiras...',
    searchAria: 'Buscar produtos de bebê',
    searchBtn: 'Buscar',
    cartSummaryBtn: 'Resumo ({{count}})',
    rateBtn: 'Avaliar App',
    intentCompare: 'Modo Comparação: Escolha uma categoria abaixo e marque 2–3 produtos para a IA comparar.',
    intentRecommend: 'Modo Recomendação IA: Abra uma categoria para ver Gold, Platinum e Premium e comparar com IA.',
    intentInfo: 'Modo Info Completa: Abra um produto e toque em "Ver Informações e Composição".',
    intentSearch: 'Modo Busca IA: Digite o produto, necessidade do bebê ou marca acima.',
    closeGuideAria: 'Fechar guia',
    catListAria: 'Lista de Categorias',
    noCategoryTitle: 'Nenhuma Categoria Disponível',
    noCategoryDesc: 'Ainda não há produtos em estoque nesta loja. Volte ao Início ou fale com a equipe.',
    backHomeBtn: 'Voltar ao Início',
    catCountProducts: '{{count}} Produtos',
    viewCatalog: 'Ver Catálogo',
    openCategoryBtn: 'Abrir Categoria →',
    brandListHeading: 'Marcas em {{cat}}',
    brandListDesc: 'Toque em uma marca abaixo para filtrar os produtos.',
    brandCountSummary: '{{brands}} Marcas · {{products}} Produtos',
    allBrandsBtn: 'Todas as Marcas',
    aiTierTitle: 'Faixas de Preço IA:',
    aiTierDesc: 'As faixas Gold, Platinum e Premium ajudam a comparar rapidamente conforme seu orçamento.',
    notFoundTitle: 'Produto não encontrado',
    notFoundDesc: 'Tente outra palavra-chave ou escolha uma das categorias disponíveis.',
    seeAllCatBtn: 'Ver Todas as Categorias',
    noFilterMatchTitle: 'Nenhum produto neste filtro',
    showAllCategoryProducts: 'Mostrar Todos desta Categoria',
    backToListAria: 'Voltar à lista',
    backShort: 'Voltar',
    closeDetailAria: 'Fechar detalhes',
    availableStock: 'Disponível ({{qty}} na loja)',
    variantLabel: 'Variante',
    standardVal: 'Padrão',
    sizeLabel: 'Tamanho / Volume',
    notAvailableYet: 'Ainda não disponível',
    ageLabel: 'Idade Recomendada',
    seePackage: 'Ver instruções da embalagem',
    tierLabel: 'Faixa de Preço',
    storePriceTag: 'Preço da Loja',
    specsTitle: 'Ingredientes e Especificações',
    compositionLabel: 'Composição:',
    specsLabel: 'Especificações:',
    infoNotAvailable: 'Informação não disponível',
    benefitsTitle: 'Benefícios e Modo de Uso',
    benefitsLabel: 'Benefícios:',
    usageLabel: 'Modo de Uso:',
    reviewsTitle: 'Avaliações de Clientes',
    reviewsAvg: 'Média {{avg}} / 5 em {{total}} avaliações nesta loja',
    reviewsEmpty: 'Ainda sem avaliações. Seja o primeiro a avaliar.',
    rateProductLabel: 'Avaliar Produto:',
    giveStarsAria: 'Dar {{stars}} estrelas',
    reviewAuthorPh: 'Seu nome (opcional)',
    reviewCommentPh: 'Escreva sua opinião sobre o produto...',
    reviewStoredSafe: 'Salvo com segurança para esta loja',
    savingReview: 'Salvando...',
    submitReviewBtn: 'Enviar Avaliação',
    sourcePrefix: 'Fonte:',
    verifiedStoreFallback: 'Dados verificados da loja',
    removeFromCompare: 'Remover da Comparação',
    selectToCompareModal: 'Selecionar para Comparar',
    buyNowBtn: 'Comprar Agora',
    compareSelectedCount: '{{count}}/3 produtos selecionados para comparar',
    resetBtn: 'Limpar',
    selectMin2: 'Escolha Mín. 2 Produtos',
    compareWithAi: 'COMPARAR COM IA',
    watchAdForAi: 'VER ANÚNCIO · 1X IA',
    useOneTimeAi: 'USAR 1X RECURSO IA',
    watchAdAiHint: 'Assista 1 anúncio em vídeo sem pular para liberar 1x IA',
    oneTimeAiReadyHint: '1x IA liberado · toque no botão para usar agora',
  },
  ms: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Paling Jimat)', subtitle: 'Kumpulan harga jimat berbanding pesaing dalam kategori ini' },
      PLATINUM: { shortLabel: 'Platinum (Pertengahan)', subtitle: 'Kumpulan harga pertengahan berbanding pesaing kategori ini' },
      PREMIUM: { shortLabel: 'Premium (Tertinggi)', subtitle: 'Kumpulan harga premium berbanding pesaing kategori ini' },
    },
    tierNames: { ALL: 'Semua', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: 'Diskaun {{pct}}%',
    saveAmount: 'Jimat {{amt}}',
    loadFail: 'Gagal memuatkan produk daripada storan peranti.',
    reviewSaved: 'Ulasan anda berjaya disimpan untuk produk ini.',
    reviewSaveFail: 'Gagal menyimpan ulasan produk.',
    otherBrand: 'Lain-lain',
    outOfStock: 'Stok Habis',
    stockCount: 'Stok {{qty}}',
    defaultDesc: 'Maklumat lengkap & komposisi tersedia di butiran produk.',
    viewInfoBtn: 'Lihat Maklumat & Komposisi',
    selectedForCompare: 'Dipilih untuk Dibandingkan',
    maxThreeProducts: 'Maksimum 3 Produk',
    selectToCompare: 'Pilih untuk Dibandingkan',
    buyBtn: 'Beli',
    allCategoriesBtn: 'Semua Kategori',
    homeBtn: 'Utama',
    searchHeadingPrefix: 'Hasil Carian:',
    catalogHeading: 'Katalog Produk Bayi & Ibu',
    showingBrand: 'Memaparkan jenama {{brand}}',
    categorySubtitle: 'Pilih jenama atau lihat produk daripada harga jimat hingga premium',
    defaultSubtitle: 'Pilih kategori produk atau cari jenama kegemaran anda',
    searchPlaceholder: 'Cari susu, lampin, botol, jenama...',
    searchAria: 'Cari produk bayi',
    searchBtn: 'Cari',
    cartSummaryBtn: 'Ringkasan Belian ({{count}})',
    rateBtn: 'Beri Penilaian',
    intentCompare: 'Mod Bandingkan Produk: Pilih kategori di bawah, kemudian tanda 2–3 produk untuk dibandingkan oleh AI.',
    intentRecommend: 'Mod Cadangan AI: Buka kategori untuk melihat pilihan Gold, Platinum hingga Premium dan bandingkan dengan AI.',
    intentInfo: 'Mod Maklumat Lengkap: Buka kategori atau cari produk, kemudian ketuk "Lihat Maklumat & Komposisi".',
    intentSearch: 'Mod Carian AI: Taip nama produk, keperluan bayi, atau jenama di atas untuk carian pantas.',
    closeGuideAria: 'Tutup panduan',
    catListAria: 'Senarai Kategori Produk',
    noCategoryTitle: 'Belum Ada Kategori Produk Tersedia',
    noCategoryDesc: 'Buat masa ini tiada produk berstok di katalog kedai. Sila kembali ke Utama atau hubungi kakitangan.',
    backHomeBtn: 'Kembali ke Utama',
    catCountProducts: '{{count}} Produk',
    viewCatalog: 'Lihat Katalog',
    openCategoryBtn: 'Buka Kategori →',
    brandListHeading: 'Senarai Jenama di {{cat}}',
    brandListDesc: 'Ketuk nama jenama di bawah untuk melihat produk pilihan anda.',
    brandCountSummary: '{{brands}} Jenama · {{products}} Produk',
    allBrandsBtn: 'Semua Jenama',
    aiTierTitle: 'Kumpulan Harga AI:',
    aiTierDesc: 'Pengelompokan Gold, Platinum dan Premium membantu anda membandingkan kelas harga mengikut bajet keluarga.',
    notFoundTitle: 'Produk tidak ditemui',
    notFoundDesc: 'Cuba kata kunci lain atau pilih salah satu kategori produk yang tersedia.',
    seeAllCatBtn: 'Lihat Semua Kategori',
    noFilterMatchTitle: 'Tiada produk pada penapis ini',
    showAllCategoryProducts: 'Papar Semua Produk Kategori Ini',
    backToListAria: 'Kembali ke senarai produk',
    backShort: 'Kembali',
    closeDetailAria: 'Tutup butiran produk',
    availableStock: 'Tersedia ({{qty}} di kedai)',
    variantLabel: 'Varian',
    standardVal: 'Standard',
    sizeLabel: 'Saiz / Isipadu',
    notAvailableYet: 'Belum tersedia',
    ageLabel: 'Cadangan Umur Guna',
    seePackage: 'Lihat arahan bungkusan',
    tierLabel: 'Kumpulan Harga',
    storePriceTag: 'Harga Kedai',
    specsTitle: 'Bahan & Spesifikasi',
    compositionLabel: 'Komposisi / Bahan:',
    specsLabel: 'Spesifikasi:',
    infoNotAvailable: 'Maklumat belum tersedia',
    benefitsTitle: 'Manfaat & Panduan Penggunaan',
    benefitsLabel: 'Manfaat:',
    usageLabel: 'Cara Guna:',
    reviewsTitle: 'Ulasan Pelanggan',
    reviewsAvg: 'Purata {{avg}} / 5 daripada {{total}} ulasan produk di kedai ini',
    reviewsEmpty: 'Belum ada ulasan untuk produk ini. Jadilah yang pertama memberi ulasan.',
    rateProductLabel: 'Beri Penilaian Produk:',
    giveStarsAria: 'Beri {{stars}} bintang',
    reviewAuthorPh: 'Nama anda (pilihan)',
    reviewCommentPh: 'Tulis pengalaman/ulasan produk...',
    reviewStoredSafe: 'Disimpan selamat untuk kedai ini',
    savingReview: 'Menyimpan...',
    submitReviewBtn: 'Hantar Ulasan',
    sourcePrefix: 'Sumber maklumat:',
    verifiedStoreFallback: 'Data disahkan kedai',
    removeFromCompare: 'Buang daripada Perbandingan',
    selectToCompareModal: 'Pilih untuk Bandingkan',
    buyNowBtn: 'Beli Sekarang',
    compareSelectedCount: '{{count}}/3 produk dipilih untuk dibandingkan',
    resetBtn: 'Set Semula',
    selectMin2: 'Pilih Min. 2 Produk',
    compareWithAi: 'BANDINGKAN DENGAN AI',
    watchAdForAi: 'TONTON IKLAN · 1X CIRI AI',
    useOneTimeAi: 'GUNAKAN 1X CIRI AI',
    watchAdAiHint: 'Tonton 1 iklan video tanpa langkau untuk buka 1x Ciri AI',
    oneTimeAiReadyHint: '1x Ciri AI telah dibuka · tekan butang untuk guna sekarang',
  },
};

function formatDiscountSummary(
  product: ProductRecord,
  copy: (typeof CATALOG_COPY)['id']
): string | null {
  if (!product.originalPrice || product.originalPrice <= product.storePrice) {
    return null;
  }
  const savings = product.originalPrice - product.storePrice;
  if (product.discountType === 'percent' && product.discountValue && product.discountValue > 0) {
    return copy.discountPct.replace('{{pct}}', String(Math.round(product.discountValue)));
  }
  return copy.saveAmount.replace('{{amt}}', formatRupiah(savings));
}

const PASTEL_CARD_THEMES = [
  {
    border: 'border-sky-200 hover:border-sky-300',
    shadow: 'shadow-[0_12px_32px_rgba(148,163,184,0.16)]',
    badgeBorder: 'border-sky-200',
  },
  {
    border: 'border-amber-200 hover:border-amber-300',
    shadow: 'shadow-[0_12px_32px_rgba(148,163,184,0.16)]',
    badgeBorder: 'border-amber-200',
  },
  {
    border: 'border-emerald-200 hover:border-emerald-300',
    shadow: 'shadow-[0_12px_32px_rgba(148,163,184,0.16)]',
    badgeBorder: 'border-emerald-200',
  },
  {
    border: 'border-orange-200 hover:border-orange-300',
    shadow: 'shadow-[0_12px_32px_rgba(148,163,184,0.16)]',
    badgeBorder: 'border-orange-200',
  },
];

interface RotatingCategoryVisualProps {
  categorySlug: CategorySlug;
  fallbackUrl: string;
  photos: string[];
  alt: string;
}

const RotatingCategoryVisual: React.FC<RotatingCategoryVisualProps> = ({
  categorySlug,
  fallbackUrl,
  photos,
  alt,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % photos.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [photos]);

  if (photos.length === 0) {
    return (
      <ProductVisual
        categorySlug={categorySlug}
        photoUrl={fallbackUrl}
        alt={alt}
        className="w-full h-full"
      />
    );
  }

  if (photos.length === 1) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#F4F8FD]">
        <img
          src={photos[0]}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#F4F8FD]">
      {photos.map((photoUrl, idx) => {
        const isActive = idx === activeIndex % photos.length;
        return (
          <img
            key={`${categorySlug}-slide-${idx}`}
            src={photoUrl}
            alt={isActive ? alt : ''}
            aria-hidden={!isActive}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-700 ease-out will-change-transform ${
              isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'
            }`}
          />
        );
      })}
    </div>
  );
};

export const ConsumerCatalogView: React.FC<ConsumerCatalogViewProps> = ({
  store,
  sessionId,
  isBarcodeConsumerMode = false,
  isTrialMode = false,
  initialIntent = null,
  onClearIntent,
  selectedProducts,
  cartCount,
  hasVideoAds = false,
  aiRewardUnlocked = false,
  onToggleSelectProduct,
  onResetSelection,
  onStartAIComparison,
  onBuyProduct,
  onOpenCheckout,
  onOpenRating,
  onBackHome,
}) => {
  const { language, getCategoryName, getCategorySubtitle, tr } = useI18n();
  const copy = CATALOG_COPY[language] || CATALOG_COPY.id;
  const trialBadgeEnabled = Boolean(isTrialMode || store.isTrial);
  const [activeCategory, setActiveCategory] = useState<CategorySlug | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<StoreCategoryRecord[]>([]);
  const [categoryPhotosMap, setCategoryPhotosMap] = useState<Map<CategorySlug, string[]>>(
    () => new Map()
  );
  const [showcaseLoading, setShowcaseLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [detailProduct, setDetailProduct] = useState<ProductRecord | null>(null);
  const [tierFilter, setTierFilter] = useState<'ALL' | PriceTier>('ALL');

  // Product reviews bound strictly to store_id + product_id (zero AI calls)
  const [productReviews, setProductReviews] = useState<ProductReviewRecord[]>([]);
  const [reviewSummary, setReviewSummary] = useState<{
    averageRating: number;
    totalReviews: number;
  }>({ averageRating: 0, totalReviews: 0 });
  const [reviewRating, setReviewRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');
  const [syncNonce, setSyncNonce] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialIntent === 'ai_search') {
      setActiveCategory(null);
      setActiveSearchQuery('');
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 160);
      return () => window.clearTimeout(timer);
    }
  }, [initialIntent]);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.storeId !== store.id) return;
      if (detail.topic === 'products') {
        setSyncNonce((n) => n + 1);
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
    return () => window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
  }, [store.id]);

  const selectedIds = new Set(selectedProducts.map((p) => p.id));

  // Load consumer-visible categories (strictly categories with active product & stock > 0 on store_id)
  useEffect(() => {
    let cancelled = false;
    const loadCatalogShowcase = async () => {
      setShowcaseLoading(true);
      try {
        const catalogPayload = await dataRepository.listCategoriesForConsumer(store.id, {
          preferServer: true,
        });
        if (!cancelled) {
          setVisibleCategories(catalogPayload.categories);
          setCategoryPhotosMap(catalogPayload.photosMap);
        }
      } catch {
        if (!cancelled) {
          setVisibleCategories([]);
        }
      } finally {
        if (!cancelled) {
          setShowcaseLoading(false);
        }
      }
    };

    if (!activeCategory && !activeSearchQuery) {
      loadCatalogShowcase();
    }
    return () => {
      cancelled = true;
    };
  }, [store.id, isBarcodeConsumerMode, activeCategory, activeSearchQuery, syncNonce]);

  // Load reviews for the opened product detail modal purely from dataRepository
  useEffect(() => {
    if (!detailProduct) {
      setProductReviews([]);
      setReviewSummary({ averageRating: 0, totalReviews: 0 });
      setReviewNotice('');
      return;
    }
    let cancelled = false;
    const loadReviews = async () => {
      const [reviews, summary] = await Promise.all([
        dataRepository.listProductReviews(store.id, detailProduct.id),
        dataRepository.getProductReviewSummary(store.id, detailProduct.id),
      ]);
      if (!cancelled) {
        setProductReviews(reviews);
        setReviewSummary({
          averageRating: summary.averageRating,
          totalReviews: summary.totalReviews,
        });
      }
    };
    loadReviews();
    let unsubReviews: () => void = () => {};
    if (isFirebaseConfigured && !isTrialStore(store)) {
      unsubReviews = subscribeStoreReviewsInFirestore(store.id, () => {
        void loadReviews();
      });
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      unsubReviews();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [store.id, store.isTrial, detailProduct]);

  useEffect(() => {
    if (!activeCategory && !activeSearchQuery) {
      setProducts([]);
      return;
    }

    let cancelled = false;
    const loadProducts = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        if (activeSearchQuery) {
          const results = await dataRepository.searchProducts(store.id, activeSearchQuery, {
            preferServer: true,
            sessionId,
          });
          if (!cancelled) {
            setProducts(results);
          }
        } else if (activeCategory) {
          const list = await dataRepository.listProductsByCategory(store.id, activeCategory, {
            preferServer: true,
            sessionId,
          });
          if (!cancelled) {
            setProducts(list);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message ? tr(err.message) : copy.loadFail);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [store.id, activeCategory, activeSearchQuery, sessionId, isBarcodeConsumerMode, syncNonce]);

  const handleSelectCategory = (slug: CategorySlug) => {
    setActiveSearchQuery('');
    setSearchInput('');
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveCategory(slug);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveSearchQuery(q);
  };

  const handleOpenDetail = (product: ProductRecord) => {
    setReviewAuthor('');
    setReviewComment('');
    setReviewRating(5);
    setReviewNotice('');
    setDetailProduct(product);
    if (sessionId) {
      dataRepository.logActivity(store.id, sessionId, 'product_view', product.id, {}).catch(() => {});
    }
  };

  const handleSubmitProductReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProduct || reviewSubmitting) return;
    setReviewSubmitting(true);
    setReviewNotice('');
    try {
      await dataRepository.submitProductReview({
        store_id: store.id,
        product_id: detailProduct.id,
        session_id: sessionId,
        rating: reviewRating,
        customer_name: reviewAuthor,
        comment: reviewComment,
      });
      const [reviews, summary] = await Promise.all([
        dataRepository.listProductReviews(store.id, detailProduct.id),
        dataRepository.getProductReviewSummary(store.id, detailProduct.id),
      ]);
      setProductReviews(reviews);
      setReviewSummary({
        averageRating: summary.averageRating,
        totalReviews: summary.totalReviews,
      });
      setReviewComment('');
      setReviewNotice(copy.reviewSaved);
    } catch (err: any) {
      setReviewNotice(err?.message ? tr(err.message) : copy.reviewSaveFail);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleBackToCategories = () => {
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setActiveSearchQuery('');
    setSearchInput('');
    setTierFilter('ALL');
  };

  const brandsInCategory = useMemo(() => extractBrandsFromProducts(products), [products]);

  const filteredCategoryProducts = useMemo(() => {
    if (selectedBrand === 'ALL') return products;
    const target = selectedBrand.toLowerCase();
    return products.filter(
      (p) => ((p.brand || '').trim() || copy.otherBrand).toLowerCase() === target
    );
  }, [products, selectedBrand, copy.otherBrand]);

  const renderProductCard = (product: ProductRecord, cardIdx = 0) => {
    const isSelected = selectedIds.has(product.id);
    const maxReached = !isSelected && selectedProducts.length >= 3;
    const outOfStock = product.stockQty <= 0;
    const effectiveTier = product.aiPriceTier ?? product.priceTier;
    const discountLabel = formatDiscountSummary(product, copy);
    const theme = PASTEL_CARD_THEMES[cardIdx % PASTEL_CARD_THEMES.length];

    return (
      <div key={product.id} className={`relative animate-pastel-enter stagger-${(cardIdx % 6) + 1}`}>
        <CatalogCardDecorations variant={cardIdx} />

        <article
          className={`relative z-10 h-full flex flex-col justify-between bg-white rounded-3xl border transition-all duration-200 overflow-hidden ${
            isSelected
              ? 'border-[#FCD34D] ring-4 ring-[#BAE6FD]/70 shadow-[0_18px_40px_rgba(56,189,248,0.22)]'
              : `${theme.border} ${theme.shadow}`
          }`}
        >
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="catalog_detail"
          positionClass="top-3 right-3"
        />
        <div>
          <div className="p-2.5 sm:p-3 pb-0">
            <div className="relative rounded-2xl overflow-hidden border border-sky-100 bg-[#F0F9FF]">
              <ProductVisual
                categorySlug={product.categorySlug}
                photoUrl={product.primaryPhotoUrl}
                alt={`${product.brand} ${product.name}`}
                className="w-full aspect-[4/3]"
              />
              <span
                className={`absolute top-2.5 left-2.5 z-10 w-10 h-10 rounded-full bg-white/95 border ${theme.badgeBorder} shadow-xs flex items-center justify-center`}
              >
                <CategoryIconBadge slug={product.categorySlug} className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="px-5 pt-4 pb-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#475569] truncate">
                <span>{product.brand}</span>
                {product.sizeVolume ? (
                  <>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span>{product.sizeVolume}</span>
                  </>
                ) : null}
              </p>
              {effectiveTier && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] shrink-0">
                  <TierBadgeIcon tier={effectiveTier} className="w-3.5 h-3.5" />
                  {effectiveTier}
                </span>
              )}
            </div>

            <div>
              <h3 className="font-display text-lg sm:text-xl 2xl:text-[22px] font-extrabold text-[#1E293B] leading-snug">
                {product.name}
              </h3>
              {(product.variant || product.ageRecommendation) && (
                <p className="text-xs text-[#475569] mt-0.5 truncate">
                  {[product.variant, product.ageRecommendation].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className="pt-1 flex items-end justify-between gap-2">
              <div>
                {discountLabel && product.originalPrice && (
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                      {formatRupiah(product.originalPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-rose-600">{discountLabel}</span>
                  </div>
                )}
                <p className="font-mono text-xl 2xl:text-2xl font-bold text-[#0369A1] tabular-nums leading-none">
                  {formatRupiah(product.storePrice)}
                </p>
              </div>
              <span
                className={`text-xs font-bold shrink-0 ${
                  outOfStock ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {outOfStock ? copy.outOfStock : copy.stockCount.replace('{{qty}}', String(product.stockQty))}
              </span>
            </div>

            <p className="text-sm text-[#475569] line-clamp-2 leading-relaxed pt-1">
              {product.description || product.benefits || copy.defaultDesc}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-5 pt-3 flex flex-col gap-2.5 border-t border-sky-100 bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => handleOpenDetail(product)}
            className="w-full min-h-[44px] px-3 sm:px-4 py-2 rounded-full bg-white border border-sky-200 hover:bg-sky-50 text-[#1E293B] font-bold text-xs sm:text-sm leading-tight text-center transition-all cursor-pointer btn-pastel-spring"
          >
            {copy.viewInfoBtn}
          </button>

          <button
            type="button"
            disabled={maxReached || outOfStock}
            onClick={() => onToggleSelectProduct(product)}
            className={`w-full min-h-[44px] px-3 sm:px-4 py-2 rounded-full font-bold text-xs sm:text-sm leading-tight text-center flex items-center justify-center gap-1.5 transition-all cursor-pointer btn-pastel-spring ${
              isSelected
                ? 'bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D] hover:bg-[#FDE68A]'
                : outOfStock || maxReached
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:bg-[#BAE6FD]/60'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>{copy.selectedForCompare}</span>
              </>
            ) : outOfStock ? (
              copy.outOfStock
            ) : maxReached ? (
              copy.maxThreeProducts
            ) : (
              copy.selectToCompare
            )}
          </button>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onBuyProduct(product)}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 border border-[#7DD3FC] disabled:border-slate-200 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(56,189,248,0.22)] disabled:shadow-none btn-pastel-spring"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>{outOfStock ? copy.outOfStock : copy.buyBtn}</span>
          </button>
        </div>
        </article>
      </div>
    );
  };

  const groupedByTier: Array<{ tier: PriceTier; items: ProductRecord[] }> = (
    ['GOLD', 'PLATINUM', 'PREMIUM'] as PriceTier[]
  )
    .filter((tier) => tierFilter === 'ALL' || tierFilter === tier)
    .map((tier) => ({
      tier,
      items: filteredCategoryProducts.filter((p) => (p.aiPriceTier ?? p.priceTier) === tier),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <main
      className={`w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-8 space-y-6 overflow-x-clip ${
        selectedProducts.length > 0 ? 'pb-44 sm:pb-36' : 'pb-10'
      }`}
    >
      {/* Soft Baby Pastel Header & Search Bar */}
      <div className="relative bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 pr-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="catalog_search"
          positionClass="top-2.5 right-2.5"
        />
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={activeCategory || activeSearchQuery ? handleBackToCategories : onBackHome}
            aria-label={activeCategory || activeSearchQuery ? copy.allCategoriesBtn : copy.homeBtn}
            className="min-h-[44px] sm:min-h-[46px] px-3.5 sm:px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 btn-pastel-spring"
          >
            {activeCategory || activeSearchQuery ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                {copy.allCategoriesBtn}
              </>
            ) : (
              <>
                <Home className="w-4 h-4" />
                {copy.homeBtn}
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {activeCategory && (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center shrink-0">
                <CategoryIconBadge slug={activeCategory} className="w-5 h-5" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B] truncate">
                {activeSearchQuery
                  ? `${copy.searchHeadingPrefix} "${activeSearchQuery}"`
                  : activeCategory
                    ? getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                    : copy.catalogHeading}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] truncate">
                {store.name} ·{' '}
                {activeCategory
                  ? selectedBrand !== 'ALL'
                    ? copy.showingBrand.replace('{{brand}}', selectedBrand)
                    : copy.categorySubtitle
                  : copy.defaultSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0 min-w-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 w-full sm:w-72 xl:w-80 2xl:w-96 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchAria}
                className="w-full min-h-[46px] pl-10 pr-3 sm:pr-4 py-2 rounded-full bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#38BDF8] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-[46px] px-4 sm:px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#1E293B] text-sm font-display font-extrabold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(56,189,248,0.22)] btn-pastel-spring"
            >
              {copy.searchBtn}
            </button>
          </form>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCheckout}
              className="min-h-[46px] px-4 py-2 rounded-full bg-gradient-to-r from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border border-[#6EE7B7] text-[#064E3B] text-sm font-display font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-xs btn-pastel-spring"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              {copy.cartSummaryBtn.replace('{{count}}', String(cartCount))}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRating}
            className="min-h-[46px] px-5 py-2 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-display font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(251,191,36,0.22)] btn-pastel-spring"
          >
            <Star className="w-4 h-4 text-[#B45309] fill-[#F59E0B]" />
            {copy.rateBtn}
          </button>
        </div>
      </div>

      {/* Contextual helper strip when opened via Beranda or Bottom Nav */}
      {initialIntent && (
        <div
          className={`rounded-3xl border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm shadow-xs animate-pastel-enter ${
            initialIntent === 'compare'
              ? 'bg-[#E0F2FE]/90 border-[#BAE6FD] text-[#0C4A6E]'
              : initialIntent === 'recommend' || initialIntent === 'ai_search'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]'
                : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
          }`}
        >
          <p className="font-semibold leading-snug">
            {initialIntent === 'compare' && copy.intentCompare}
            {initialIntent === 'recommend' && copy.intentRecommend}
            {initialIntent === 'info' && copy.intentInfo}
            {initialIntent === 'ai_search' && copy.intentSearch}
          </p>
          {onClearIntent && (
            <button
              type="button"
              onClick={onClearIntent}
              aria-label={copy.closeGuideAria}
              className="w-9 h-9 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* B.1 STRUCTURED CATEGORY GRID WITH SOFT PASTEL CARDS & SMOOTH 2-SECOND ROTATION */}
      {!activeCategory && !activeSearchQuery && (
        <section aria-label={copy.catListAria} className="space-y-4">
          {showcaseLoading && visibleCategories.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white/90 rounded-3xl border border-sky-200 h-[340px] animate-pulse"
                />
              ))}
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-3 animate-pastel-enter">
              <p className="font-display text-xl font-extrabold text-[#1E293B]">
                {copy.noCategoryTitle}
              </p>
              <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.noCategoryDesc}</p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[46px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
              >
                {copy.backHomeBtn}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
              {visibleCategories.map((cat, idx) => {
                const catPhotos = categoryPhotosMap.get(cat.slug) || [];
                const catCount = cat.availableCount;
                const theme = PASTEL_CARD_THEMES[idx % PASTEL_CARD_THEMES.length];
                const localizedCatName = getCategoryName(cat.slug, cat.name);
                const localizedCatSub = getCategorySubtitle(cat.slug, cat.subtitle);

                return (
                  <div key={cat.slug} className={`relative animate-pastel-enter stagger-${(idx % 6) + 1}`}>
                    <CatalogCardDecorations variant={idx} />
                    <TrialInfoBadge
                      enabled={trialBadgeEnabled}
                      featureKey="catalog_categories"
                      positionClass="top-3 right-3"
                    />

                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat.slug)}
                      className={`group relative z-10 w-full h-full text-left bg-white rounded-3xl border ${theme.border} ${theme.shadow} overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col`}
                    >
                      <div className="p-2.5 sm:p-3 pb-0 w-full">
                        <div className="relative w-full aspect-[4/3] rounded-2xl bg-[#F0F9FF] border border-sky-100 overflow-hidden">
                          <RotatingCategoryVisual
                            categorySlug={cat.slug}
                            fallbackUrl={cat.imageUrl || ''}
                            photos={catPhotos}
                            alt={localizedCatName}
                          />
                          <span
                            className={`absolute top-3 left-3 z-10 w-11 h-11 rounded-full bg-white/95 border ${theme.badgeBorder} shadow-xs flex items-center justify-center`}
                          >
                            <CategoryIconBadge slug={cat.slug} className="w-5 h-5" />
                          </span>
                        </div>
                      </div>

                      <div className="px-5 pt-4 pb-5 flex-1 flex flex-col justify-between gap-4 w-full">
                        <div>
                          <h2 className="font-display text-xl sm:text-[22px] font-extrabold text-[#1E293B] group-hover:text-[#0369A1] transition-colors leading-tight">
                            {localizedCatName}
                          </h2>
                          <p className="text-sm text-[#475569] mt-1 leading-snug">
                            {localizedCatSub}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-sky-100">
                          <span className="text-sm font-bold text-[#0369A1] tabular-nums">
                            {catCount > 0
                              ? copy.catCountProducts.replace('{{count}}', String(catCount))
                              : copy.viewCatalog}
                          </span>
                          <span className="min-h-[42px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-[#7DD3FC] group-hover:brightness-[1.03] text-[#1E293B] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs group-hover:translate-x-0.5 transition-all whitespace-nowrap shrink-0">
                            {copy.openCategoryBtn}
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* B.2 PRODUCT LISTING (CATEGORY WITH BRAND LISTING OR SEARCH) */}
      {(activeCategory || activeSearchQuery) && (
        <section className="space-y-6">
          {/* Brand Listing for the opened Category */}
          {activeCategory && products.length > 0 && (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-3 shadow-[0_12px_32px_rgba(148,163,184,0.16)] animate-pastel-enter">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    {copy.brandListHeading.replace(
                      '{{cat}}',
                      getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                    )}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">{copy.brandListDesc}</p>
                </div>
                <span className="text-xs font-bold text-[#0369A1] shrink-0 tabular-nums">
                  {copy.brandCountSummary
                    .replace('{{brands}}', String(brandsInCategory.length))
                    .replace('{{products}}', String(products.length))}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedBrand('ALL')}
                  className={`min-h-[44px] px-4 py-2 rounded-full border font-display font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap btn-pastel-spring ${
                    selectedBrand === 'ALL'
                      ? 'bg-[#BAE6FD] border-[#38BDF8] text-[#1E293B] shadow-xs'
                      : 'bg-[#F0F9FF] border-sky-200 text-[#1E293B] hover:border-[#38BDF8]'
                  }`}
                >
                  <span>{copy.allBrandsBtn}</span>
                  <span className="text-xs opacity-80 font-sans tabular-nums">
                    ({products.length})
                  </span>
                </button>

                {brandsInCategory.map((b) => {
                  const isActive = selectedBrand.toLowerCase() === b.key;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setSelectedBrand(isActive ? 'ALL' : b.label)}
                      className={`min-h-[44px] px-4 py-2 rounded-full border font-display font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap btn-pastel-spring ${
                        isActive
                          ? 'bg-[#BAE6FD] border-[#38BDF8] text-[#1E293B] shadow-xs'
                          : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50 hover:border-[#38BDF8]'
                      }`}
                    >
                      <span>{b.label}</span>
                      <span className="text-xs opacity-80 font-sans tabular-nums">
                        ({b.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tier Filter Bar & Competitor Price Grouping Info */}
          {activeCategory && products.length > 0 && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white/95 rounded-3xl border border-sky-200 p-4 shadow-[0_12px_32px_rgba(148,163,184,0.14)] animate-pastel-enter">
              <div className="flex items-start gap-2.5 text-sm text-[#475569]">
                <Info className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
                <p>
                  <strong className="font-bold text-[#1E293B]">{copy.aiTierTitle}</strong>{' '}
                  {copy.aiTierDesc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F0F9FF] rounded-2xl sm:rounded-full border border-sky-200 max-w-full self-start lg:self-auto">
                {(
                  [
                    { key: 'ALL', label: copy.tierNames.ALL },
                    { key: 'GOLD', label: copy.tierNames.GOLD },
                    { key: 'PLATINUM', label: copy.tierNames.PLATINUM },
                    { key: 'PREMIUM', label: copy.tierNames.PREMIUM },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTierFilter(tab.key)}
                    className={`min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      tierFilter === tab.key
                        ? 'bg-white border border-sky-300 text-[#1E293B] shadow-xs'
                        : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    {tab.key !== 'ALL' && (
                      <TierBadgeIcon tier={tab.key} className="w-3.5 h-3.5" />
                    )}
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white/90 rounded-3xl border border-sky-200 h-[420px] animate-pulse"
                />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-rose-800 text-sm">
              {errorMsg}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              <p className="font-display text-xl font-extrabold text-[#1E293B] mb-2">
                {copy.notFoundTitle}
              </p>
              <p className="text-sm text-[#475569] mb-6">{copy.notFoundDesc}</p>
              <button
                type="button"
                onClick={handleBackToCategories}
                className="min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
              >
                {copy.seeAllCatBtn}
              </button>
            </div>
          ) : activeSearchQuery ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 sm:gap-7">
              {products.map((product, idx) => renderProductCard(product, idx))}
            </div>
          ) : groupedByTier.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-4">
              <p className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.noFilterMatchTitle}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand('ALL');
                  setTierFilter('ALL');
                }}
                className="min-h-[44px] px-5 py-2 rounded-full bg-sky-50 border border-sky-200 text-[#0369A1] font-display font-bold text-sm cursor-pointer btn-pastel-spring"
              >
                {copy.showAllCategoryProducts}
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {groupedByTier.map(({ tier, items }) => {
                const styleMeta =
                  tier === 'GOLD'
                    ? {
                        headerBg: 'bg-gradient-to-r from-[#FEF3C7] via-[#FFFBEB] to-white',
                        border: 'border-[#FDE68A]',
                        accentText: 'text-[#78350F]',
                      }
                    : tier === 'PLATINUM'
                      ? {
                          headerBg: 'bg-gradient-to-r from-[#E0F2FE] via-[#F0F9FF] to-white',
                          border: 'border-[#BAE6FD]',
                          accentText: 'text-[#0C4A6E]',
                        }
                      : {
                          headerBg: 'bg-gradient-to-r from-[#D1FAE5] via-[#ECFDF5] to-white',
                          border: 'border-[#A7F3D0]',
                          accentText: 'text-[#065F46]',
                        };
                const tierCopy = copy.tierMeta[tier];
                return (
                  <div key={tier} className="space-y-5">
                    <div
                      className={`rounded-3xl border ${styleMeta.border} ${styleMeta.headerBg} px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-[0_10px_28px_rgba(148,163,184,0.14)]`}
                    >
                      <h2
                        className={`font-display text-base sm:text-lg font-extrabold flex items-center gap-2 ${styleMeta.accentText}`}
                      >
                        <TierBadgeIcon tier={tier} className="w-5 h-5" />
                        {tierCopy.shortLabel}
                      </h2>
                      <span className="text-xs sm:text-sm text-[#475569] font-medium">
                        {tierCopy.subtitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 sm:gap-7">
                      {items.map((product, idx) => renderProductCard(product, idx))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* PRODUCT DETAIL MODAL */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDetailProduct(null);
            }
          }}
        >
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-enter">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-6 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  aria-label={copy.backToListAria}
                  className="min-h-[42px] px-3.5 py-2 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] font-bold text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>{copy.backShort}</span>
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#475569] truncate">
                    {detailProduct.brand} ·{' '}
                    {getCategoryName(
                      detailProduct.categorySlug,
                      CATEGORY_MAP[detailProduct.categorySlug]?.name
                    )}
                  </p>
                  <h2
                    id="detail-modal-title"
                    className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] truncate"
                  >
                    {detailProduct.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label={copy.closeDetailAria}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 sm:gap-6 items-start">
                <div className="sm:col-span-5">
                  <ProductVisual
                    categorySlug={detailProduct.categorySlug}
                    photoUrl={detailProduct.primaryPhotoUrl}
                    alt={detailProduct.name}
                    fit="contain"
                    className="w-full aspect-square rounded-2xl border border-slate-200"
                  />
                </div>
                <div className="sm:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      {formatDiscountSummary(detailProduct, copy) && detailProduct.originalPrice && (
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                            {formatRupiah(detailProduct.originalPrice)}
                          </span>
                          <span className="text-xs font-bold text-rose-700">
                            {formatDiscountSummary(detailProduct, copy)}
                          </span>
                        </div>
                      )}
                      <span className="font-mono text-2xl font-bold text-[#0F4C81] tabular-nums">
                        {formatRupiah(detailProduct.storePrice)}
                      </span>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        detailProduct.stockQty > 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {detailProduct.stockQty > 0
                        ? copy.availableStock.replace('{{qty}}', String(detailProduct.stockQty))
                        : copy.outOfStock}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-100">
                    <div>
                      <dt className="text-slate-500 text-xs">{copy.variantLabel}</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.variant || copy.standardVal}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">{copy.sizeLabel}</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.sizeVolume || copy.notAvailableYet}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">{copy.ageLabel}</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.ageRecommendation || copy.seePackage}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">{copy.tierLabel}</dt>
                      <dd className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                        {(detailProduct.aiPriceTier ?? detailProduct.priceTier) && (
                          <TierBadgeIcon
                            tier={(detailProduct.aiPriceTier ?? detailProduct.priceTier)!}
                            className="w-4 h-4"
                          />
                        )}
                        {detailProduct.aiPriceTier || detailProduct.priceTier || copy.storePriceTag}
                      </dd>
                    </div>
                  </dl>

                  {detailProduct.competitorPriceNote && (
                    <p className="text-xs text-slate-600 bg-sky-50/70 border border-sky-100 rounded-xl p-2.5">
                      {detailProduct.competitorPriceNote}
                    </p>
                  )}

                  {detailProduct.description && (
                    <p className="text-sm text-slate-700 leading-relaxed pt-1">
                      {detailProduct.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
                <div className="bg-[#F8FBFE] rounded-2xl p-4 border border-slate-200/80">
                  <h3 className="font-display font-bold text-slate-900 mb-1.5">{copy.specsTitle}</h3>
                  <p className="text-slate-700 leading-relaxed mb-2">
                    <span className="font-semibold">{copy.compositionLabel}</span>{' '}
                    {detailProduct.composition || copy.infoNotAvailable}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-semibold">{copy.specsLabel}</span>{' '}
                    {detailProduct.specifications || copy.infoNotAvailable}
                  </p>
                </div>

                <div className="bg-[#F8FBFE] rounded-2xl p-4 border border-slate-200/80">
                  <h3 className="font-display font-bold text-slate-900 mb-1.5">
                    {copy.benefitsTitle}
                  </h3>
                  <p className="text-slate-700 leading-relaxed mb-2">
                    <span className="font-semibold">{copy.benefitsLabel}</span>{' '}
                    {detailProduct.benefits || copy.infoNotAvailable}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-semibold">{copy.usageLabel}</span>{' '}
                    {detailProduct.usageInstructions || copy.infoNotAvailable}
                  </p>
                </div>
              </div>

              {/* Ulasan Konsumen terikat store_id + product_id (tanpa panggilan AI) */}
              <div className="bg-[#FFFDF6] rounded-2xl p-4 border border-[#F3DFB1] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-slate-900">{copy.reviewsTitle}</h3>
                    <p className="text-xs text-slate-600">
                      {reviewSummary.totalReviews > 0
                        ? copy.reviewsAvg
                            .replace('{{avg}}', reviewSummary.averageRating.toFixed(1))
                            .replace('{{total}}', String(reviewSummary.totalReviews))
                        : copy.reviewsEmpty}
                    </p>
                  </div>
                  {reviewSummary.totalReviews > 0 && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFE9A3] border border-[#F2C964] text-xs font-extrabold text-[#593F0A]">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                      {reviewSummary.averageRating.toFixed(1)} ({reviewSummary.totalReviews})
                    </span>
                  )}
                </div>

                <form onSubmit={handleSubmitProductReview} className="space-y-2.5 bg-white rounded-xl p-3 border border-amber-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {copy.rateProductLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      {([1, 2, 3, 4, 5] as const).map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setReviewRating(starVal)}
                          aria-label={copy.giveStarsAria.replace('{{stars}}', String(starVal))}
                          className="p-1 rounded-lg hover:bg-amber-50 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              starVal <= reviewRating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder={copy.reviewAuthorPh}
                      maxLength={60}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder={copy.reviewCommentPh}
                      maxLength={400}
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {reviewNotice ? (
                      <p className="text-xs font-medium text-emerald-700">{reviewNotice}</p>
                    ) : (
                      <span className="text-[11px] text-slate-400">{copy.reviewStoredSafe}</span>
                    )}
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="min-h-[38px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] disabled:bg-slate-200 disabled:border-slate-200 text-[#1E293B] text-xs font-bold transition-all cursor-pointer btn-pastel-spring"
                    >
                      {reviewSubmitting ? copy.savingReview : copy.submitReviewBtn}
                    </button>
                  </div>
                </form>

                {productReviews.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {productReviews.slice(0, 6).map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white rounded-xl p-2.5 border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">{rev.customer_name}</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-500" />
                            ))}
                          </span>
                        </div>
                        {rev.comment && <p className="text-slate-600 leading-snug">{rev.comment}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    {copy.sourcePrefix} {detailProduct.verifiedSource || copy.verifiedStoreFallback}
                  </span>
                </p>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={
                      detailProduct.stockQty <= 0 ||
                      (!selectedIds.has(detailProduct.id) && selectedProducts.length >= 3)
                    }
                    onClick={() => {
                      onToggleSelectProduct(detailProduct);
                      setDetailProduct(null);
                    }}
                    className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 disabled:bg-slate-200 disabled:text-slate-500 text-[#0369A1] font-bold text-sm text-center transition-all cursor-pointer btn-pastel-spring"
                  >
                    {detailProduct.stockQty <= 0
                      ? copy.outOfStock
                      : selectedIds.has(detailProduct.id)
                        ? copy.removeFromCompare
                        : copy.selectToCompareModal}
                  </button>

                  <button
                    type="button"
                    disabled={detailProduct.stockQty <= 0}
                    onClick={() => {
                      const target = detailProduct;
                      setDetailProduct(null);
                      onBuyProduct(target);
                    }}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    {detailProduct.stockQty <= 0 ? copy.outOfStock : copy.buyNowBtn}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* B.3 STICKY BOTTOM COMPARISON BAR (Docked cleanly above Bottom Navigation Bar) */}
      {selectedProducts.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] sm:bottom-16 z-30 bg-white/95 backdrop-blur-md border-t border-sky-200 text-[#1E293B] shadow-[0_-8px_24px_rgba(148,163,184,0.16)]">
          <div className="relative max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-3 pr-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <TrialInfoBadge
              enabled={trialBadgeEnabled}
              featureKey="catalog_compare_bar"
              positionClass="top-2 right-2"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                {copy.compareSelectedCount.replace('{{count}}', String(selectedProducts.length))}
              </p>
              <p className="text-[11px] sm:text-xs text-[#475569] truncate">
                {selectedProducts.length >= 2 && hasVideoAds
                  ? aiRewardUnlocked
                    ? copy.oneTimeAiReadyHint
                    : copy.watchAdAiHint
                  : selectedProducts.map((p) => p.name).join(' · ')}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onResetSelection}
                className="min-h-[42px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 rounded-full border border-sky-200 bg-sky-50 text-[#1E293B] hover:bg-sky-100 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap btn-pastel-spring"
              >
                {copy.resetBtn}
              </button>
              <button
                type="button"
                disabled={selectedProducts.length < 2}
                onClick={onStartAIComparison}
                className={`flex-1 sm:flex-initial min-h-[42px] sm:min-h-[44px] px-4 sm:px-6 py-2 rounded-full border disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap btn-pastel-spring ${
                  selectedProducts.length >= 2 && hasVideoAds && aiRewardUnlocked
                    ? 'bg-gradient-to-r from-[#D1FAE5] via-[#A7F3D0] to-[#FEF08A] hover:brightness-[1.03] border-[#34D399] shadow-[0_6px_18px_rgba(16,185,129,0.28)]'
                    : 'bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border-[#FCD34D] shadow-[0_6px_16px_rgba(251,191,36,0.22)]'
                }`}
              >
                {selectedProducts.length >= 2 && hasVideoAds && !aiRewardUnlocked ? (
                  <Film className="w-4 h-4 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                {selectedProducts.length < 2
                  ? copy.selectMin2
                  : !hasVideoAds
                    ? copy.compareWithAi
                    : aiRewardUnlocked
                      ? copy.useOneTimeAi
                      : copy.watchAdForAi}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
