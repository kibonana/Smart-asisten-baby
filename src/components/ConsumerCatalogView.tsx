import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Home,
  Package,
  PackageCheck,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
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
import { TierBadgeIcon } from './MockupIcons';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

interface ConsumerCatalogViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isBarcodeConsumerMode?: boolean;
  isTrialMode?: boolean;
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

type CatalogMenuMode = 'home' | 'search' | 'brand' | 'product';

const SKU_PER_PAGE = 6; // 3 SKUs per row x max 2 rows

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
    // New 3-menu & pagination copy
    menuSearchTitle: string;
    menuSearchSubtitle: string;
    menuSearchInputPlaceholder: string;
    menuBrandTitle: string;
    menuBrandSubtitle: string;
    menuProductTitle: string;
    menuProductSubtitle: string;
    backToCatalogMenu: string;
    backToCategories: string;
    backToBrandList: string;
    pickCategoryForBrand: string;
    pickCategoryForProduct: string;
    brandCountSku: string;
    brandStartingFrom: string;
    allProductsInCatHeading: string;
    allProductsInCatDesc: string;
    skuPageInfo: string;
    prevPageAria: string;
    nextPageAria: string;
    prevShort: string;
    nextShort: string;
    tierFilterLabel: string;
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
    outOfStock: 'Habis',
    stockCount: 'Stok {{qty}}',
    defaultDesc: 'Lihat detail produk untuk info bahan dan aturan pakai lengkap.',
    viewInfoBtn: 'Detail',
    selectedForCompare: 'Dipilih',
    maxThreeProducts: 'Maks. 3',
    selectToCompare: 'Bandingkan',
    buyBtn: '+ Keranjang',
    allCategoriesBtn: 'Semua Kategori',
    homeBtn: 'Beranda',
    searchHeadingPrefix: 'Hasil Pencarian:',
    catalogHeading: 'Katalog Produk',
    showingBrand: 'Brand {{brand}}',
    categorySubtitle: 'Pilih kategori produk yang ingin Anda lihat',
    defaultSubtitle: 'Pilih menu Pencarian, Brand, atau Produk di bawah ini',
    searchPlaceholder: 'Cari nama produk, merek, kategori, barcode...',
    searchAria: 'Cari nama produk, merek, kategori, atau barcode',
    searchBtn: 'Cari',
    cartSummaryBtn: 'Keranjang ({{count}})',
    rateBtn: 'Beri Penilaian',
    catListAria: 'Daftar Kategori Produk',
    noCategoryTitle: 'Belum Ada Produk Tersedia',
    noCategoryDesc: 'Saat ini belum ada produk dengan stok tersedia di katalog toko. Silakan kembali ke Beranda atau hubungi pegawai toko.',
    backHomeBtn: 'Kembali ke Beranda',
    catCountProducts: '{{count}} Produk',
    viewCatalog: 'Lihat Katalog',
    openCategoryBtn: 'Buka Kategori →',
    brandListHeading: 'Daftar Brand · {{cat}}',
    brandListDesc: 'Klik salah satu brand di bawah untuk melihat daftar produknya.',
    brandCountSummary: '{{brands}} Brand · {{products}} Produk',
    allBrandsBtn: 'Semua Brand',
    aiTierTitle: 'Kelompok Harga:',
    aiTierDesc: 'Pilih Gold, Platinum, atau Premium di atas untuk menyaring produk kategori ini.',
    notFoundTitle: 'Produk tidak ditemukan',
    notFoundDesc: 'Coba ketik kata kunci lain atau kembali ke Menu Katalog.',
    seeAllCatBtn: 'Kembali ke Menu Katalog',
    noFilterMatchTitle: 'Tidak ada produk pada pilihan ini',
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
    menuSearchTitle: 'Pencarian',
    menuSearchSubtitle: 'Ketik nama produk, merek, kategori, atau barcode',
    menuSearchInputPlaceholder: 'Ketik nama produk, merek, kategori, atau barcode...',
    menuBrandTitle: 'Brand',
    menuBrandSubtitle: 'Pilih kategori lalu pilih brand favorit',
    menuProductTitle: 'Produk',
    menuProductSubtitle: 'Pilih kategori & filter Gold, Platinum, Premium',
    backToCatalogMenu: 'Menu Katalog',
    backToCategories: 'Daftar Kategori',
    backToBrandList: 'Daftar Brand',
    pickCategoryForBrand: 'Pilih Kategori Produk (Menu Brand)',
    pickCategoryForProduct: 'Pilih Kategori Produk (Menu Produk)',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: 'Mulai {{price}}',
    allProductsInCatHeading: 'Semua Produk · {{cat}}',
    allProductsInCatDesc: 'Menampilkan seluruh produk {{cat}} dari semua brand',
    skuPageInfo: 'Halaman {{page}} / {{total}} ({{count}} produk)',
    prevPageAria: 'Halaman sebelumnya',
    nextPageAria: 'Halaman berikutnya',
    prevShort: 'Sebelumnya',
    nextShort: 'Berikutnya',
    tierFilterLabel: 'Filter Kelas Produk:',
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
    outOfStock: '售罄',
    stockCount: '库存 {{qty}}',
    defaultDesc: '完整成分与规格请查看商品详情。',
    viewInfoBtn: '详情',
    selectedForCompare: '已选',
    maxThreeProducts: '最多3',
    selectToCompare: '对比',
    buyBtn: '+ 购物袋',
    allCategoriesBtn: '全部分类',
    homeBtn: '首页',
    searchHeadingPrefix: '搜索结果：',
    catalogHeading: '商品目录',
    showingBrand: '品牌 {{brand}}',
    categorySubtitle: '请选择要浏览的商品分类',
    defaultSubtitle: '请选择下方搜索、品牌或商品分类',
    searchPlaceholder: '输入商品名称...',
    searchAria: '输入商品名称',
    searchBtn: '搜索',
    cartSummaryBtn: '购物袋 ({{count}})',
    rateBtn: '去评分',
    catListAria: '商品分类列表',
    noCategoryTitle: '暂无可用商品',
    noCategoryDesc: '当前门店暂无现货商品。请返回首页或联系门店工作人员。',
    backHomeBtn: '返回首页',
    catCountProducts: '{{count}} 件',
    viewCatalog: '浏览目录',
    openCategoryBtn: '进入分类 →',
    brandListHeading: '品牌列表 · {{cat}}',
    brandListDesc: '点击下方品牌查看该品牌下的商品。',
    brandCountSummary: '{{brands}} 个品牌 · {{products}} 件商品',
    allBrandsBtn: '全部品牌',
    aiTierTitle: '价格分档：',
    aiTierDesc: '可在上方选择 Gold、Platinum 或 Premium 进行筛选。',
    notFoundTitle: '未找到相关商品',
    notFoundDesc: '请尝试其他关键词或返回目录菜单。',
    seeAllCatBtn: '返回目录菜单',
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
    menuSearchTitle: '搜索',
    menuSearchSubtitle: '输入商品名称直接查找',
    menuSearchInputPlaceholder: '输入商品名称...',
    menuBrandTitle: '品牌',
    menuBrandSubtitle: '先选分类再挑选心仪品牌',
    menuProductTitle: '商品',
    menuProductSubtitle: '按分类浏览并筛选 Gold / Platinum / Premium',
    backToCatalogMenu: '目录菜单',
    backToCategories: '分类列表',
    backToBrandList: '品牌列表',
    pickCategoryForBrand: '选择商品分类（品牌）',
    pickCategoryForProduct: '选择商品分类（商品）',
    brandCountSku: '{{count}} 款',
    brandStartingFrom: '{{price}} 起',
    allProductsInCatHeading: '全部商品 · {{cat}}',
    allProductsInCatDesc: '展示 {{cat}} 分类下所有品牌的商品',
    skuPageInfo: '第 {{page}} / {{total}} 页（共 {{count}} 件）',
    prevPageAria: '上一页',
    nextPageAria: '下一页',
    prevShort: '上一页',
    nextShort: '下一页',
    tierFilterLabel: '筛选档位：',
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
    outOfStock: 'Out',
    stockCount: 'Stock {{qty}}',
    defaultDesc: 'Full details & ingredients are available inside product details.',
    viewInfoBtn: 'Details',
    selectedForCompare: 'Picked',
    maxThreeProducts: 'Max 3',
    selectToCompare: 'Compare',
    buyBtn: '+ Cart',
    allCategoriesBtn: 'All Categories',
    homeBtn: 'Home',
    searchHeadingPrefix: 'Search Results:',
    catalogHeading: 'Product Catalog',
    showingBrand: 'Brand {{brand}}',
    categorySubtitle: 'Choose a category to explore',
    defaultSubtitle: 'Choose Search, Brand, or Product below',
    searchPlaceholder: 'Type product name...',
    searchAria: 'Type product name',
    searchBtn: 'Search',
    cartSummaryBtn: 'Cart ({{count}})',
    rateBtn: 'Rate App',
    catListAria: 'Product Categories',
    noCategoryTitle: 'No Products Available Yet',
    noCategoryDesc: 'There are currently no in-stock products in this store catalog. Return Home or ask store staff.',
    backHomeBtn: 'Back to Home',
    catCountProducts: '{{count}} Items',
    viewCatalog: 'View Catalog',
    openCategoryBtn: 'Open Category →',
    brandListHeading: 'Brands · {{cat}}',
    brandListDesc: 'Tap any brand below to view its products.',
    brandCountSummary: '{{brands}} Brands · {{products}} Products',
    allBrandsBtn: 'All Brands',
    aiTierTitle: 'Price Tiers:',
    aiTierDesc: 'Filter this category by Gold, Platinum, or Premium at the top.',
    notFoundTitle: 'No products found',
    notFoundDesc: 'Try another keyword or return to the Catalog Menu.',
    seeAllCatBtn: 'Back to Catalog Menu',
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
    menuSearchTitle: 'Search',
    menuSearchSubtitle: 'Type a product name to search directly',
    menuSearchInputPlaceholder: 'Type product name...',
    menuBrandTitle: 'Brand',
    menuBrandSubtitle: 'Choose a category then pick a brand',
    menuProductTitle: 'Products',
    menuProductSubtitle: 'Choose a category & filter Gold, Platinum, Premium',
    backToCatalogMenu: 'Catalog Menu',
    backToCategories: 'Categories',
    backToBrandList: 'Brand List',
    pickCategoryForBrand: 'Select Category (Brands)',
    pickCategoryForProduct: 'Select Category (Products)',
    brandCountSku: '{{count}} SKUs',
    brandStartingFrom: 'From {{price}}',
    allProductsInCatHeading: 'All Products · {{cat}}',
    allProductsInCatDesc: 'Showing all {{cat}} products from every brand',
    skuPageInfo: 'Page {{page}} / {{total}} ({{count}} items)',
    prevPageAria: 'Previous page',
    nextPageAria: 'Next page',
    prevShort: 'Prev',
    nextShort: 'Next',
    tierFilterLabel: 'Filter Tier:',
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
    outOfStock: 'Esgotado',
    stockCount: 'Est. {{qty}}',
    defaultDesc: 'Informações completas e composição nos detalhes do produto.',
    viewInfoBtn: 'Detalhes',
    selectedForCompare: 'Escolhido',
    maxThreeProducts: 'Máx. 3',
    selectToCompare: 'Comparar',
    buyBtn: '+ Carrinho',
    allCategoriesBtn: 'Todas as Categorias',
    homeBtn: 'Início',
    searchHeadingPrefix: 'Resultados:',
    catalogHeading: 'Catálogo de Produtos',
    showingBrand: 'Marca {{brand}}',
    categorySubtitle: 'Escolha uma categoria para visualizar',
    defaultSubtitle: 'Escolha Busca, Marca ou Produto abaixo',
    searchPlaceholder: 'Digite o nome do produto...',
    searchAria: 'Digite o nome do produto',
    searchBtn: 'Buscar',
    cartSummaryBtn: 'Carrinho ({{count}})',
    rateBtn: 'Avaliar App',
    catListAria: 'Lista de Categorias',
    noCategoryTitle: 'Nenhum Produto Disponível',
    noCategoryDesc: 'Ainda não há produtos em estoque nesta loja. Volte ao Início ou fale com a equipe.',
    backHomeBtn: 'Voltar ao Início',
    catCountProducts: '{{count}} Itens',
    viewCatalog: 'Ver Catálogo',
    openCategoryBtn: 'Abrir Categoria →',
    brandListHeading: 'Marcas · {{cat}}',
    brandListDesc: 'Toque em uma marca abaixo para ver os produtos.',
    brandCountSummary: '{{brands}} Marcas · {{products}} Produtos',
    allBrandsBtn: 'Todas as Marcas',
    aiTierTitle: 'Faixas de Preço:',
    aiTierDesc: 'Filtre por Gold, Platinum ou Premium no topo.',
    notFoundTitle: 'Produto não encontrado',
    notFoundDesc: 'Tente outra palavra-chave ou volte ao Menu do Catálogo.',
    seeAllCatBtn: 'Voltar ao Menu do Catálogo',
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
    menuSearchTitle: 'Busca',
    menuSearchSubtitle: 'Digite o nome do produto para buscar',
    menuSearchInputPlaceholder: 'Digite o nome do produto...',
    menuBrandTitle: 'Marca',
    menuBrandSubtitle: 'Escolha a categoria e depois a marca',
    menuProductTitle: 'Produtos',
    menuProductSubtitle: 'Escolha a categoria e filtre Gold, Platinum, Premium',
    backToCatalogMenu: 'Menu Catálogo',
    backToCategories: 'Categorias',
    backToBrandList: 'Lista de Marcas',
    pickCategoryForBrand: 'Escolher Categoria (Marcas)',
    pickCategoryForProduct: 'Escolher Categoria (Produtos)',
    brandCountSku: '{{count}} SKUs',
    brandStartingFrom: 'A partir {{price}}',
    allProductsInCatHeading: 'Todos Produtos · {{cat}}',
    allProductsInCatDesc: 'Mostrando todos os produtos de {{cat}} de todas as marcas',
    skuPageInfo: 'Página {{page}} / {{total}} ({{count}} itens)',
    prevPageAria: 'Página anterior',
    nextPageAria: 'Próxima página',
    prevShort: 'Anterior',
    nextShort: 'Próxima',
    tierFilterLabel: 'Filtrar Faixa:',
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
    outOfStock: 'Habis',
    stockCount: 'Stok {{qty}}',
    defaultDesc: 'Maklumat lengkap & komposisi tersedia di butiran produk.',
    viewInfoBtn: 'Butiran',
    selectedForCompare: 'Dipilih',
    maxThreeProducts: 'Maks. 3',
    selectToCompare: 'Bandingkan',
    buyBtn: '+ Troli',
    allCategoriesBtn: 'Semua Kategori',
    homeBtn: 'Utama',
    searchHeadingPrefix: 'Hasil Carian:',
    catalogHeading: 'Katalog Produk',
    showingBrand: 'Jenama {{brand}}',
    categorySubtitle: 'Pilih kategori produk untuk dilihat',
    defaultSubtitle: 'Pilih menu Carian, Jenama, atau Produk di bawah',
    searchPlaceholder: 'Taip nama produk...',
    searchAria: 'Taip nama produk',
    searchBtn: 'Cari',
    cartSummaryBtn: 'Troli ({{count}})',
    rateBtn: 'Beri Penilaian',
    catListAria: 'Senarai Kategori Produk',
    noCategoryTitle: 'Belum Ada Produk Tersedia',
    noCategoryDesc: 'Buat masa ini tiada produk berstok di katalog kedai. Sila kembali ke Utama atau hubungi kakitangan.',
    backHomeBtn: 'Kembali ke Utama',
    catCountProducts: '{{count}} Item',
    viewCatalog: 'Lihat Katalog',
    openCategoryBtn: 'Buka Kategori →',
    brandListHeading: 'Senarai Jenama · {{cat}}',
    brandListDesc: 'Ketuk nama jenama di bawah untuk melihat produk.',
    brandCountSummary: '{{brands}} Jenama · {{products}} Produk',
    allBrandsBtn: 'Semua Jenama',
    aiTierTitle: 'Kumpulan Harga:',
    aiTierDesc: 'Pilih Gold, Platinum, atau Premium di bahagian atas untuk menapis.',
    notFoundTitle: 'Produk tidak ditemui',
    notFoundDesc: 'Cuba kata kunci lain atau kembali ke Menu Katalog.',
    seeAllCatBtn: 'Kembali ke Menu Katalog',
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
    menuSearchTitle: 'Carian',
    menuSearchSubtitle: 'Taip nama produk untuk cari terus',
    menuSearchInputPlaceholder: 'Taip nama produk...',
    menuBrandTitle: 'Jenama',
    menuBrandSubtitle: 'Pilih kategori kemudian pilih jenama',
    menuProductTitle: 'Produk',
    menuProductSubtitle: 'Pilih kategori & tapis Gold, Platinum, Premium',
    backToCatalogMenu: 'Menu Katalog',
    backToCategories: 'Senarai Kategori',
    backToBrandList: 'Senarai Jenama',
    pickCategoryForBrand: 'Pilih Kategori Produk (Jenama)',
    pickCategoryForProduct: 'Pilih Kategori Produk (Produk)',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: 'Dari {{price}}',
    allProductsInCatHeading: 'Semua Produk · {{cat}}',
    allProductsInCatDesc: 'Memaparkan semua produk {{cat}} daripada semua jenama',
    skuPageInfo: 'Halaman {{page}} / {{total}} ({{count}} produk)',
    prevPageAria: 'Halaman sebelumnya',
    nextPageAria: 'Halaman berikutnya',
    prevShort: 'Sebelumnya',
    nextShort: 'Berikutnya',
    tierFilterLabel: 'Tapis Kelas Produk:',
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
    shadow: 'shadow-[0_10px_24px_rgba(148,163,184,0.14)]',
  },
  {
    border: 'border-amber-200 hover:border-amber-300',
    shadow: 'shadow-[0_10px_24px_rgba(148,163,184,0.14)]',
  },
  {
    border: 'border-emerald-200 hover:border-emerald-300',
    shadow: 'shadow-[0_10px_24px_rgba(148,163,184,0.14)]',
  },
  {
    border: 'border-orange-200 hover:border-orange-300',
    shadow: 'shadow-[0_10px_24px_rgba(148,163,184,0.14)]',
  },
];

function withFallbackTiers(list: ProductRecord[]): ProductRecord[] {
  if (list.length === 0) return [];
  const sorted = [...list].sort((a, b) => a.storePrice - b.storePrice || a.id - b.id);
  const min = sorted[0].storePrice;
  const max = sorted[sorted.length - 1].storePrice;
  const span = max - min;

  const tierMap = new Map<number, PriceTier>();
  sorted.forEach((item, idx) => {
    let tier = item.aiPriceTier ?? item.priceTier;
    if (!tier) {
      if (span <= 0) {
        tier = 'PLATINUM';
      } else {
        const ratio = idx / Math.max(1, sorted.length - 1);
        if (ratio <= 0.34) tier = 'GOLD';
        else if (ratio <= 0.67) tier = 'PLATINUM';
        else tier = 'PREMIUM';
      }
    }
    tierMap.set(item.id, tier);
  });

  return list.map((item) => ({
    ...item,
    priceTier: item.priceTier ?? tierMap.get(item.id),
  }));
}

export const ConsumerCatalogView: React.FC<ConsumerCatalogViewProps> = ({
  store,
  sessionId,
  isBarcodeConsumerMode = false,
  isTrialMode = false,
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
  const { language, getCategoryName, tr } = useI18n();
  const copy = CATALOG_COPY[language] || CATALOG_COPY.id;
  const trialBadgeEnabled = Boolean(isTrialMode || store.isTrial);

  // 3-Menu Catalog Navigation: 'home' | 'search' | 'brand' | 'product'
  const [menuMode, setMenuMode] = useState<CatalogMenuMode>('home');
  const [activeCategory, setActiveCategory] = useState<CategorySlug | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | PriceTier>('ALL');
  const [skuPage, setSkuPage] = useState<number>(1);

  const [allShowcaseProducts, setAllShowcaseProducts] = useState<ProductRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<StoreCategoryRecord[]>([]);
  const [showcaseLoading, setShowcaseLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [detailProduct, setDetailProduct] = useState<ProductRecord | null>(null);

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

  // Reset pagination whenever filters/views change
  useEffect(() => {
    setSkuPage(1);
  }, [menuMode, activeCategory, selectedBrand, tierFilter, activeSearchQuery, searchInput]);

  const selectedIds = new Set(selectedProducts.map((p) => p.id));

  // Load store categories and in-stock storefront products immediately on mount
  useEffect(() => {
    let cancelled = false;
    const loadCatalogShowcase = async () => {
      setShowcaseLoading(true);
      setErrorMsg('');
      try {
        const catalogPayload = await dataRepository.listCategoriesForConsumer(store.id, {
          preferServer: true,
        });
        if (!cancelled) {
          setVisibleCategories(catalogPayload.categories);
          const inStock = catalogPayload.products.filter(
            (p) => p.isActive !== false && p.stockQty > 0
          );
          setAllShowcaseProducts(withFallbackTiers(inStock));
        }
      } catch (err: any) {
        if (!cancelled) {
          setVisibleCategories([]);
          setAllShowcaseProducts([]);
          setErrorMsg(err?.message ? tr(err.message) : copy.loadFail);
        }
      } finally {
        if (!cancelled) {
          setShowcaseLoading(false);
        }
      }
    };

    void loadCatalogShowcase();
    return () => {
      cancelled = true;
    };
  }, [store.id, isBarcodeConsumerMode, syncNonce, tr, copy.loadFail]);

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
      setProducts(allShowcaseProducts);
      setLoading(false);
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
            setProducts(withFallbackTiers(results.filter((p) => p.isActive !== false && p.stockQty > 0)));
          }
        } else if (activeCategory) {
          const list = await dataRepository.listProductsByCategory(store.id, activeCategory, {
            preferServer: true,
            sessionId,
          });
          if (!cancelled) {
            setProducts(withFallbackTiers(list.filter((p) => p.isActive !== false && p.stockQty > 0)));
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

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, [store.id, activeCategory, activeSearchQuery, sessionId, isBarcodeConsumerMode, syncNonce, allShowcaseProducts, tr, copy.loadFail]);

  const handleOpenMenu = (mode: CatalogMenuMode) => {
    setMenuMode(mode);
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveSearchQuery('');
    setSearchInput('');
    setSkuPage(1);
  };

  const handleSelectCategory = (slug: CategorySlug) => {
    setActiveSearchQuery('');
    setSearchInput('');
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveCategory(slug);
    setSkuPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      setActiveSearchQuery('');
      if (menuMode === 'search') {
        setMenuMode('home');
      }
      return;
    }
    setMenuMode('search');
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveSearchQuery(q);
    setSkuPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearchQuery('');
    if (menuMode === 'search') {
      setMenuMode('home');
    }
    setSkuPage(1);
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

  const handleResetToHomeMenu = () => {
    setMenuMode('home');
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setActiveSearchQuery('');
    setSearchInput('');
    setTierFilter('ALL');
    setSkuPage(1);
  };

  const hasSearchTerm = Boolean(searchInput.trim() || activeSearchQuery);
  const isHomeMenuView = menuMode === 'home' && !hasSearchTerm;

  // Map category slug -> representative product photo (used when static category image isn't defined)
  const categoryPhotoMap = useMemo(() => {
    const map = new Map<CategorySlug, string>();
    for (const item of allShowcaseProducts) {
      if (!map.has(item.categorySlug) && item.primaryPhotoUrl?.trim()) {
        map.set(item.categorySlug, item.primaryPhotoUrl.trim());
      }
    }
    return map;
  }, [allShowcaseProducts]);

  // Base products for active view (search results or selected category)
  const baseShowcaseProducts = useMemo(() => {
    if (hasSearchTerm) {
      const source = activeSearchQuery ? products : allShowcaseProducts;
      const q = (activeSearchQuery || searchInput).trim().toLowerCase();
      if (!q) return source;
      return source.filter((p) => {
        const catName = getCategoryName(p.categorySlug, CATEGORY_MAP[p.categorySlug]?.name || '').toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.variant || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          catName.includes(q)
        );
      });
    }
    if (activeCategory) {
      return products.filter((p) => p.categorySlug === activeCategory);
    }
    return allShowcaseProducts;
  }, [hasSearchTerm, activeSearchQuery, searchInput, activeCategory, products, allShowcaseProducts, getCategoryName]);

  // Enriched brand cards for the selected category in Brand flow
  const brandCardsInCategory = useMemo(() => {
    if (!activeCategory) return [];
    const brands = extractBrandsFromProducts(baseShowcaseProducts);
    return brands.map((b) => {
      const matching = baseShowcaseProducts.filter(
        (p) => ((p.brand || '').trim() || copy.otherBrand).toLowerCase() === b.key
      );
      const samplePhoto = matching.find((p) => p.primaryPhotoUrl?.trim())?.primaryPhotoUrl?.trim();
      const minPrice = matching.reduce(
        (minVal, p) => (p.storePrice < minVal ? p.storePrice : minVal),
        matching[0]?.storePrice ?? 0
      );
      return {
        ...b,
        samplePhotoUrl: samplePhoto,
        minPrice,
      };
    });
  }, [activeCategory, baseShowcaseProducts, copy.otherBrand]);

  // Tier thumbnails & counts for the active category in Product flow
  const tierFilterOptions = useMemo(() => {
    const tiers: Array<{ key: 'ALL' | PriceTier; label: string }> = [
      { key: 'ALL', label: copy.tierNames.ALL },
      { key: 'GOLD', label: copy.tierNames.GOLD },
      { key: 'PLATINUM', label: copy.tierNames.PLATINUM },
      { key: 'PREMIUM', label: copy.tierNames.PREMIUM },
    ];
    return tiers.map((t) => {
      const matching =
        t.key === 'ALL'
          ? baseShowcaseProducts
          : baseShowcaseProducts.filter((p) => (p.aiPriceTier ?? p.priceTier) === t.key);
      const photoUrl =
        matching.find((p) => p.primaryPhotoUrl?.trim())?.primaryPhotoUrl?.trim() ||
        (activeCategory ? categoryPhotoMap.get(activeCategory) : undefined);
      return {
        key: t.key,
        label: t.label,
        count: matching.length,
        photoUrl,
      };
    });
  }, [baseShowcaseProducts, activeCategory, categoryPhotoMap, copy.tierNames]);

  // Final filtered SKUs for display
  const displayedProducts = useMemo(() => {
    return baseShowcaseProducts.filter((p) => {
      if (!hasSearchTerm && menuMode === 'brand' && selectedBrand !== 'ALL') {
        const brandKey = ((p.brand || '').trim() || copy.otherBrand).toLowerCase();
        if (brandKey !== selectedBrand.toLowerCase()) return false;
      }
      if (!hasSearchTerm && menuMode === 'product' && tierFilter !== 'ALL') {
        const t = p.aiPriceTier ?? p.priceTier;
        if (t !== tierFilter) return false;
      }
      return true;
    });
  }, [baseShowcaseProducts, hasSearchTerm, menuMode, selectedBrand, tierFilter, copy.otherBrand]);

  // 3 SKUs per row, maximum 2 rows = 6 SKUs per page
  const totalSkuPages = Math.max(1, Math.ceil(displayedProducts.length / SKU_PER_PAGE));
  const safeSkuPage = Math.min(skuPage, totalSkuPages);
  const paginatedProducts = useMemo(() => {
    const start = (safeSkuPage - 1) * SKU_PER_PAGE;
    return displayedProducts.slice(start, start + SKU_PER_PAGE);
  }, [displayedProducts, safeSkuPage]);

  // Compact 3-column SKU card (zero truncation, zero overlaps, clean thumbnails)
  const renderProductCard = (product: ProductRecord, cardIdx = 0) => {
    const isSelected = selectedIds.has(product.id);
    const maxReached = !isSelected && selectedProducts.length >= 3;
    const outOfStock = product.stockQty <= 0;
    const effectiveTier = product.aiPriceTier ?? product.priceTier;
    const discountLabel = formatDiscountSummary(product, copy);
    const theme = PASTEL_CARD_THEMES[cardIdx % PASTEL_CARD_THEMES.length];

    return (
      <article
        key={product.id}
        className={`relative h-full flex flex-col justify-between bg-white rounded-2xl sm:rounded-3xl border transition-all duration-200 overflow-hidden animate-pastel-enter ${
          isSelected
            ? 'border-[#FCD34D] ring-2 sm:ring-4 ring-[#BAE6FD]/70 shadow-[0_14px_30px_rgba(56,189,248,0.22)]'
            : `${theme.border} ${theme.shadow}`
        }`}
      >
        <div className="flex-1 flex flex-col">
          {/* Small clear SKU image */}
          <div className="p-1.5 sm:p-2.5 pb-0">
            <div className="relative rounded-xl sm:rounded-2xl overflow-hidden border border-sky-100 bg-[#F8FAFC]">
              <ProductVisual
                categorySlug={product.categorySlug}
                photoUrl={product.primaryPhotoUrl}
                alt={`${product.brand} ${product.name}`}
                fit="contain"
                className="w-full h-20 sm:h-32 lg:h-36"
              />
            </div>
          </div>

          {/* Unclipped SKU typography */}
          <div className="px-2 sm:px-4 pt-2 sm:pt-3 pb-2 space-y-1 sm:space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <p className="text-[10px] sm:text-xs font-semibold text-[#0284C7] break-words leading-snug">
                {product.brand}
                {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
              </p>
              {effectiveTier && (
                <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-[#0369A1] shrink-0">
                  <TierBadgeIcon tier={effectiveTier} className="w-3 h-3 shrink-0" />
                  <span>{effectiveTier}</span>
                </span>
              )}
            </div>

            <h3 className="font-display text-[11px] sm:text-sm lg:text-base font-extrabold text-[#1E293B] leading-snug break-words">
              {product.name}
            </h3>

            {product.variant && (
              <p className="text-[10px] sm:text-xs text-[#475569] break-words leading-snug">
                {product.variant}
              </p>
            )}

            <div className="pt-0.5 flex flex-wrap items-end justify-between gap-1">
              <div className="min-w-0">
                {discountLabel && product.originalPrice && (
                  <div className="flex flex-wrap items-center gap-1 mb-0.5">
                    <span className="font-mono text-[10px] sm:text-xs text-slate-400 line-through tabular-nums">
                      {formatRupiah(product.originalPrice)}
                    </span>
                    <span className="text-[10px] font-bold text-rose-600">{discountLabel}</span>
                  </div>
                )}
                <p className="font-mono text-xs sm:text-base lg:text-lg font-extrabold text-[#0369A1] tabular-nums leading-tight break-words">
                  {formatRupiah(product.storePrice)}
                </p>
              </div>
              <span
                className={`text-[10px] sm:text-xs font-bold shrink-0 ${
                  outOfStock ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {outOfStock ? copy.outOfStock : copy.stockCount.replace('{{qty}}', String(product.stockQty))}
              </span>
            </div>
          </div>
        </div>

        {/* Clean Action Footer sized safely for 3 columns on mobile & desktop */}
        <div className="px-2 sm:px-3.5 pb-2 sm:pb-3.5 pt-2 flex flex-col gap-1.5 border-t border-sky-100 bg-[#F8FAFC]">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onBuyProduct(product)}
            className="w-full min-h-[36px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 border border-[#38BDF8] disabled:border-slate-200 text-[#0F172A] font-display font-extrabold text-[11px] sm:text-xs lg:text-sm inline-flex items-center justify-center gap-1 transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_4px_12px_rgba(56,189,248,0.18)] disabled:shadow-none btn-pastel-spring"
          >
            <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>{outOfStock ? copy.outOfStock : copy.buyBtn}</span>
          </button>

          <div className="flex flex-col sm:grid sm:grid-cols-2 gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => handleOpenDetail(product)}
              className="w-full min-h-[34px] sm:min-h-[38px] px-2 py-1.5 rounded-xl bg-white border border-sky-200 hover:bg-sky-50 text-[#1E293B] font-bold text-[10px] sm:text-xs leading-tight text-center transition-all cursor-pointer btn-pastel-spring"
            >
              {copy.viewInfoBtn}
            </button>

            <button
              type="button"
              disabled={maxReached || outOfStock}
              onClick={() => onToggleSelectProduct(product)}
              className={`w-full min-h-[34px] sm:min-h-[38px] px-2 py-1.5 rounded-xl font-bold text-[10px] sm:text-xs leading-tight text-center flex items-center justify-center gap-1 transition-all cursor-pointer btn-pastel-spring ${
                isSelected
                  ? 'bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D] hover:bg-[#FDE68A]'
                  : outOfStock || maxReached
                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                    : 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:bg-[#BAE6FD]/60'
              }`}
            >
              {isSelected ? (
                <>
                  <Check className="w-3 h-3 shrink-0" />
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
          </div>
        </div>
      </article>
    );
  };

  // Renders 3-column × 2-row (max 6 SKU) paginated grid with arrow navigation
  const renderPaginatedSkuGrid = () => {
    if (isLoadingView) {
      return (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white/90 rounded-2xl sm:rounded-3xl border border-sky-200 h-56 sm:h-72 animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (errorMsg) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-rose-800 text-sm">
          {errorMsg}
        </div>
      );
    }

    if (displayedProducts.length === 0) {
      return (
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 sm:p-10 text-center shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-4">
          <p className="font-display text-lg font-extrabold text-[#1E293B]">
            {hasSearchTerm ? copy.notFoundTitle : copy.noFilterMatchTitle}
          </p>
          <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.notFoundDesc}</p>
          {menuMode === 'product' && activeCategory && tierFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setTierFilter('ALL')}
              className="min-h-[46px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer btn-pastel-spring"
            >
              {copy.showAllCategoryProducts}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetToHomeMenu}
              className="min-h-[46px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer btn-pastel-spring"
            >
              {copy.seeAllCatBtn}
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Strict 3 SKUs per row, max 2 rows (6 SKUs per page) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:gap-5">
          {paginatedProducts.map((product, idx) => renderProductCard(product, idx))}
        </div>

        {/* Arrow Page Navigation when more than 6 SKUs */}
        {displayedProducts.length > SKU_PER_PAGE && (
          <nav
            aria-label="Navigasi Halaman Produk"
            className="bg-white/95 rounded-2xl sm:rounded-3xl border border-sky-200 px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_8px_22px_rgba(148,163,184,0.14)]"
          >
            <button
              type="button"
              disabled={safeSkuPage <= 1}
              onClick={() => setSkuPage((p) => Math.max(1, p - 1))}
              aria-label={copy.prevPageAria}
              className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-full border border-sky-200 bg-sky-50 hover:bg-sky-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed btn-pastel-spring"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>{copy.prevShort}</span>
            </button>

            <span className="text-xs sm:text-sm font-bold text-[#1E293B] text-center tabular-nums">
              {copy.skuPageInfo
                .replace('{{page}}', String(safeSkuPage))
                .replace('{{total}}', String(totalSkuPages))
                .replace('{{count}}', String(displayedProducts.length))}
            </span>

            <button
              type="button"
              disabled={safeSkuPage >= totalSkuPages}
              onClick={() => setSkuPage((p) => Math.min(totalSkuPages, p + 1))}
              aria-label={copy.nextPageAria}
              className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-full border border-sky-200 bg-sky-50 hover:bg-sky-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed btn-pastel-spring"
            >
              <span>{copy.nextShort}</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </nav>
        )}
      </div>
    );
  };

  // Renders 4 categories per row (used by both Brand and Produk menus)
  const renderCategoryGrid4Cols = (modeLabel: string) => {
    if (showcaseLoading && visibleCategories.length === 0) {
      return (
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="bg-white/90 rounded-2xl border border-sky-200 h-32 sm:h-40 animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (visibleCategories.length === 0) {
      return (
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 sm:p-10 text-center shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-3">
          <p className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
            {copy.noCategoryTitle}
          </p>
          <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.noCategoryDesc}</p>
          <button
            type="button"
            onClick={handleResetToHomeMenu}
            className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer btn-pastel-spring"
          >
            {copy.backToCatalogMenu}
          </button>
        </div>
      );
    }

    return (
      <section aria-label={copy.catListAria} className="space-y-3">
        <div className="bg-white/95 rounded-2xl sm:rounded-3xl border border-sky-200 px-4 py-3 shadow-[0_8px_22px_rgba(148,163,184,0.12)]">
          <h2 className="font-display text-sm sm:text-lg font-extrabold text-[#1E293B] leading-snug">
            {modeLabel}
          </h2>
        </div>

        {/* Strict 4 categories per row */}
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {visibleCategories.map((cat, idx) => {
            const theme = PASTEL_CARD_THEMES[idx % PASTEL_CARD_THEMES.length];
            const fallbackPhoto = categoryPhotoMap.get(cat.slug);
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => handleSelectCategory(cat.slug)}
                className={`group flex flex-col items-center justify-between bg-white rounded-2xl sm:rounded-3xl border p-2 sm:p-3.5 text-center transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring ${theme.border} ${theme.shadow}`}
              >
                <div className="w-full aspect-square sm:aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden border border-sky-100 bg-[#F8FAFC] mb-2">
                  <ProductVisual
                    categorySlug={cat.slug}
                    photoUrl={fallbackPhoto}
                    alt={getCategoryName(cat.slug, cat.name)}
                    fit={CATEGORY_MAP[cat.slug]?.imageUrl ? 'cover' : 'contain'}
                    className="w-full h-full"
                  />
                </div>
                <div className="space-y-0.5 w-full">
                  <p className="font-display text-[11px] sm:text-sm font-extrabold text-[#1E293B] leading-tight break-words">
                    {getCategoryName(cat.slug, cat.name)}
                  </p>
                  <p className="text-[10px] sm:text-xs font-semibold text-[#0284C7] tabular-nums">
                    {copy.catCountProducts.replace('{{count}}', String(cat.availableCount))}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const isLoadingView = showcaseLoading && allShowcaseProducts.length === 0 ? true : loading;

  const currentHeading = hasSearchTerm
    ? `${copy.searchHeadingPrefix} "${activeSearchQuery || searchInput.trim()}"`
    : activeCategory && menuMode === 'brand' && selectedBrand !== 'ALL'
      ? `${getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)} · ${selectedBrand}`
      : activeCategory
        ? getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
        : menuMode === 'brand'
          ? copy.menuBrandTitle
          : menuMode === 'product'
            ? copy.menuProductTitle
            : copy.catalogHeading;

  return (
    <main
      className={`w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12 pt-4 sm:pt-6 space-y-4 sm:space-y-5 overflow-x-clip ${
        selectedProducts.length > 0 ? 'pb-60 sm:pb-48' : 'pb-24 sm:pb-28'
      }`}
    >
      {/* Compact Catalog Top Header */}
      <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 pr-11 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="catalog_search"
          positionClass="top-2.5 right-2.5"
        />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              aria-label={copy.homeBtn}
              className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 btn-pastel-spring"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>{copy.homeBtn}</span>
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#1E293B] leading-snug break-words">
                {currentHeading}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                {store.name} ·{' '}
                {isHomeMenuView
                  ? copy.defaultSubtitle
                  : activeCategory
                    ? getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                    : copy.categorySubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (cartCount > 0) onOpenCheckout();
              }}
              disabled={cartCount === 0}
              className={`min-h-[44px] px-4 sm:px-5 py-2 rounded-full border text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 btn-pastel-spring ${
                cartCount > 0
                  ? 'bg-gradient-to-r from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border-[#34D399] text-[#064E3B] cursor-pointer shadow-sm'
                  : 'bg-[#F8FAFC] border-sky-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{copy.cartSummaryBtn.replace('{{count}}', String(cartCount))}</span>
            </button>

            <button
              type="button"
              onClick={onOpenRating}
              className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(251,191,36,0.22)] btn-pastel-spring"
            >
              <Star className="w-4 h-4 text-[#B45309] fill-[#F59E0B] shrink-0" />
              <span>{copy.rateBtn}</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation bar only when inside a menu or searching */}
        {!isHomeMenuView && (
          <div className="mt-3.5 pt-3.5 border-t border-sky-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetToHomeMenu}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 border border-sky-200 text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{copy.backToCatalogMenu}</span>
              </button>

              {!hasSearchTerm && activeCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory(null);
                    setSelectedBrand('ALL');
                    setTierFilter('ALL');
                    setSkuPage(1);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>{copy.backToCategories}</span>
                </button>
              )}

              {!hasSearchTerm && menuMode === 'brand' && activeCategory && selectedBrand !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrand('ALL');
                    setSkuPage(1);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#92400E] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>{copy.backToBrandList}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5 flex-1 sm:flex-initial">
                <div className="relative min-w-[170px] sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchInput(val);
                      if (!val.trim() && activeSearchQuery) {
                        setActiveSearchQuery('');
                      }
                    }}
                    placeholder={copy.searchPlaceholder}
                    aria-label={copy.searchAria}
                    className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-full bg-[#F8FAFC] border border-sky-200 text-xs sm:text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                  />
                  {(searchInput || activeSearchQuery) && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Reset"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-sky-100 text-slate-400 hover:text-[#1E293B] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#BAE6FD] hover:bg-[#7DD3FC] border border-[#38BDF8] text-[#0F172A] text-xs font-extrabold cursor-pointer shrink-0"
                >
                  {copy.searchBtn}
                </button>
              </form>

              <button
                type="button"
                onClick={() => handleOpenMenu('brand')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  !hasSearchTerm && menuMode === 'brand'
                    ? 'bg-[#0284C7] border-[#0284C7] text-white'
                    : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.menuBrandTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenMenu('product')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  !hasSearchTerm && menuMode === 'product'
                    ? 'bg-[#0284C7] border-[#0284C7] text-white'
                    : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
                }`}
              >
                <Package className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.menuProductTitle}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* VIEW 1: TAMPILAN AWAL KATALOG — HANYA 3 MENU UTAMA                    */}
      {/* 1. Pencarian | 2. Brand | 3. Produk                                   */}
      {/* ===================================================================== */}
      {isHomeMenuView && (
        <section aria-label={copy.catalogHeading} className="space-y-4">
          {allShowcaseProducts.length === 0 && !showcaseLoading ? (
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
            <div className="space-y-4">
              {/* Menu 1: Pencarian (Input ketik nama produk) */}
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-6 shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-3 animate-pastel-enter">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7] shrink-0">
                    <Search className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug">
                      1. {copy.menuSearchTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                      {copy.menuSearchSubtitle}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={copy.menuSearchInputPlaceholder}
                      aria-label={copy.searchAria}
                      className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm sm:text-base text-[#1E293B] placeholder:text-slate-400 focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#38BDF8] text-[#0F172A] text-sm font-display font-extrabold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(56,189,248,0.22)] btn-pastel-spring"
                  >
                    {copy.searchBtn}
                  </button>
                </form>
              </div>

              {/* Menu 2 (Brand) & Menu 3 (Produk) — Simetris 2 Kolom */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Menu 2: Brand */}
                <button
                  type="button"
                  onClick={() => handleOpenMenu('brand')}
                  className="text-left bg-white/95 hover:bg-[#FFFBEB]/60 rounded-3xl border border-amber-200 hover:border-amber-300 p-5 sm:p-6 shadow-[0_14px_36px_rgba(148,163,184,0.16)] flex items-center gap-4 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring animate-pastel-enter"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] flex items-center justify-center text-[#B45309] shrink-0">
                    <Tag className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] leading-snug">
                      2. {copy.menuBrandTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                      {copy.menuBrandSubtitle}
                    </p>
                  </div>
                </button>

                {/* Menu 3: Produk */}
                <button
                  type="button"
                  onClick={() => handleOpenMenu('product')}
                  className="text-left bg-white/95 hover:bg-[#ECFDF5]/60 rounded-3xl border border-emerald-200 hover:border-emerald-300 p-5 sm:p-6 shadow-[0_14px_36px_rgba(148,163,184,0.16)] flex items-center gap-4 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring animate-pastel-enter"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#D1FAE5] border border-[#6EE7B7] flex items-center justify-center text-[#047857] shrink-0">
                    <Package className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] leading-snug">
                      3. {copy.menuProductTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                      {copy.menuProductSubtitle}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: HASIL PENCARIAN (3 SKU/baris, maks 2 baris = 6 SKU + panah)   */}
      {/* ===================================================================== */}
      {hasSearchTerm && (
        <section aria-label={copy.menuSearchTitle} className="space-y-4">
          {renderPaginatedSkuGrid()}
        </section>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: MENU BRAND                                                    */}
      {/* Step 1: Kategori (4 per baris) -> Step 2: Daftar Brand -> Step 3: SKU */}
      {/* ===================================================================== */}
      {!hasSearchTerm && menuMode === 'brand' && (
        <section aria-label={copy.menuBrandTitle} className="space-y-4">
          {!activeCategory ? (
            renderCategoryGrid4Cols(copy.pickCategoryForBrand)
          ) : selectedBrand === 'ALL' ? (
            <div className="space-y-4">
              {/* Category Header for Brand List */}
              <div className="bg-white/95 rounded-3xl border border-amber-200 p-4 sm:p-5 shadow-[0_12px_30px_rgba(148,163,184,0.14)] flex flex-wrap items-center gap-3.5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border border-amber-200 bg-[#FFFBEB] shrink-0">
                  <ProductVisual
                    categorySlug={activeCategory}
                    photoUrl={categoryPhotoMap.get(activeCategory)}
                    alt={getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)}
                    fit={CATEGORY_MAP[activeCategory]?.imageUrl ? 'cover' : 'contain'}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                    {copy.brandListHeading.replace(
                      '{{cat}}',
                      getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                    )}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                    {copy.brandCountSummary
                      .replace('{{brands}}', String(brandCardsInCategory.length))
                      .replace('{{products}}', String(baseShowcaseProducts.length))}{' '}
                    · {copy.brandListDesc}
                  </p>
                </div>
              </div>

              {isLoadingView ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="bg-white/90 rounded-2xl border border-amber-200 h-28 animate-pulse"
                    />
                  ))}
                </div>
              ) : brandCardsInCategory.length === 0 ? (
                <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center space-y-3">
                  <p className="font-display text-base font-extrabold text-[#1E293B]">
                    {copy.notFoundTitle}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveCategory(null)}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    {copy.backToCategories}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {brandCardsInCategory.map((brandItem, idx) => {
                    const theme = PASTEL_CARD_THEMES[idx % PASTEL_CARD_THEMES.length];
                    return (
                      <button
                        key={brandItem.key}
                        type="button"
                        onClick={() => {
                          setSelectedBrand(brandItem.label);
                          setSkuPage(1);
                        }}
                        className={`bg-white rounded-2xl sm:rounded-3xl border p-3 sm:p-4 text-left flex items-center gap-3 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring ${theme.border} ${theme.shadow}`}
                      >
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border border-sky-100 bg-[#F8FAFC] shrink-0">
                          <ProductVisual
                            categorySlug={activeCategory}
                            photoUrl={brandItem.samplePhotoUrl}
                            alt={brandItem.label}
                            fit="contain"
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-display text-xs sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                            {brandItem.label}
                          </p>
                          <p className="text-[11px] sm:text-xs font-semibold text-[#0284C7]">
                            {copy.brandCountSku.replace('{{count}}', String(brandItem.count))}
                          </p>
                          <p className="font-mono text-[10px] sm:text-xs font-bold text-[#475569] tabular-nums">
                            {copy.brandStartingFrom.replace(
                              '{{price}}',
                              formatRupiah(brandItem.minPrice)
                            )}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Selected Brand Summary Header */}
              <div className="bg-white/95 rounded-2xl sm:rounded-3xl border border-sky-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_8px_22px_rgba(148,163,184,0.12)]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl overflow-hidden border border-sky-100 bg-[#F8FAFC] shrink-0">
                    <ProductVisual
                      categorySlug={activeCategory}
                      photoUrl={
                        displayedProducts.find((p) => p.primaryPhotoUrl?.trim())?.primaryPhotoUrl ||
                        categoryPhotoMap.get(activeCategory)
                      }
                      alt={selectedBrand}
                      fit="contain"
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm sm:text-lg font-extrabold text-[#1E293B] leading-snug break-words">
                      {selectedBrand} · {getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)}
                    </h2>
                    <p className="text-xs text-[#475569]">
                      {copy.catCountProducts.replace('{{count}}', String(displayedProducts.length))}
                    </p>
                  </div>
                </div>
              </div>

              {renderPaginatedSkuGrid()}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* VIEW 4: MENU PRODUK                                                   */}
      {/* Step 1: Kategori (4 per baris) -> Step 2: Filter Gold/Platinum/Premium*/}
      {/* + Gambar Produk Kategori + Grid 3x2 (6 SKU/layar) & Navigasi Panah    */}
      {/* ===================================================================== */}
      {!hasSearchTerm && menuMode === 'product' && (
        <section aria-label={copy.menuProductTitle} className="space-y-4">
          {!activeCategory ? (
            renderCategoryGrid4Cols(copy.pickCategoryForProduct)
          ) : (
            <div className="space-y-4">
              {/* Top Category Visual + Gold / Platinum / Premium Filter Bar */}
              <div className="bg-white/95 rounded-3xl border border-emerald-200 p-4 sm:p-5 shadow-[0_12px_30px_rgba(148,163,184,0.14)] space-y-3.5">
                <div className="flex flex-wrap items-center gap-3.5">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-emerald-200 bg-[#F0FDF4] shrink-0">
                    <ProductVisual
                      categorySlug={activeCategory}
                      photoUrl={categoryPhotoMap.get(activeCategory)}
                      alt={getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)}
                      fit={CATEGORY_MAP[activeCategory]?.imageUrl ? 'cover' : 'contain'}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                      {copy.allProductsInCatHeading.replace(
                        '{{cat}}',
                        getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                      )}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                      {copy.allProductsInCatDesc.replace(
                        '{{cat}}',
                        getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)
                      )}
                    </p>
                  </div>
                </div>

                {/* Top Tier Filter Bar: Semua + Gold + Platinum + Premium + Category Product Image */}
                <div className="pt-3 border-t border-emerald-100 space-y-2">
                  <p className="text-xs font-bold text-[#047857]">{copy.tierFilterLabel}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    {tierFilterOptions.map((opt) => {
                      const isActive = tierFilter === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            setTierFilter(opt.key);
                            setSkuPage(1);
                          }}
                          className={`flex items-center gap-2.5 p-2 sm:p-2.5 rounded-2xl border text-left transition-all cursor-pointer btn-pastel-spring ${
                            isActive
                              ? 'bg-[#ECFDF5] border-[#10B981] ring-2 ring-[#A7F3D0] text-[#064E3B] shadow-xs'
                              : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-sky-50'
                          }`}
                        >
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl overflow-hidden border border-sky-100 bg-white shrink-0">
                            <ProductVisual
                              categorySlug={activeCategory}
                              photoUrl={opt.photoUrl}
                              alt={`${getCategoryName(activeCategory, CATEGORY_MAP[activeCategory]?.name)} ${opt.label}`}
                              fit="contain"
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              {opt.key !== 'ALL' && (
                                <TierBadgeIcon tier={opt.key} className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="font-display text-xs sm:text-sm font-extrabold leading-tight break-words">
                                {opt.label}
                              </span>
                            </div>
                            <p className="text-[10px] sm:text-xs font-semibold text-[#475569] tabular-nums">
                              {copy.catCountProducts.replace('{{count}}', String(opt.count))}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {renderPaginatedSkuGrid()}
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
                  <p className="text-xs font-semibold text-[#475569] break-words leading-snug">
                    {detailProduct.brand} ·{' '}
                    {getCategoryName(
                      detailProduct.categorySlug,
                      CATEGORY_MAP[detailProduct.categorySlug]?.name
                    )}
                  </p>
                  <h2
                    id="detail-modal-title"
                    className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words"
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
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] sm:bottom-[68px] z-30 bg-white/95 backdrop-blur-md border-t border-sky-200 text-[#1E293B] shadow-[0_-8px_24px_rgba(148,163,184,0.16)]">
          <div className="relative max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-3 pr-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <TrialInfoBadge
              enabled={trialBadgeEnabled}
              featureKey="catalog_compare_bar"
              positionClass="top-2 right-2"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[#1E293B] break-words leading-snug">
                {copy.compareSelectedCount.replace('{{count}}', String(selectedProducts.length))}
              </p>
              <p className="text-[11px] sm:text-xs text-[#475569] break-words leading-snug">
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
