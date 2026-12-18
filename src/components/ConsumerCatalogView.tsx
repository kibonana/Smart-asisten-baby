import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Package,
  PackageCheck,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatRupiah, resolveCategoryName } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { toFriendlyErrorMessage } from '../services/apiClient';
import { dataRepository, extractBrandsFromProducts } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  subscribeStoreCategoriesInFirestore,
  subscribeStoreReviewsInFirestore,
} from '../services/firestoreSync';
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

interface ConsumerCatalogViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isBarcodeConsumerMode?: boolean;
  cartCount: number;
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
  de: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Günstigste)', subtitle: 'Preiswerte Auswahl im Vergleich zur Kategorie' },
      PLATINUM: { shortLabel: 'Platinum (Mittelklasse)', subtitle: 'Ausgewogene Mittelklasse in dieser Kategorie' },
      PREMIUM: { shortLabel: 'Premium (Spitzenklasse)', subtitle: 'Hochwertige Premium-Auswahl in dieser Kategorie' },
    },
    tierNames: { ALL: 'Alle', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}% Rabatt',
    saveAmount: '{{amt}} sparen',
    loadFail: 'Produkte konnten nicht aus dem Gerätespeicher geladen werden.',
    reviewSaved: 'Ihre Bewertung wurde für dieses Produkt gespeichert.',
    reviewSaveFail: 'Produktbewertung konnte nicht gespeichert werden.',
    otherBrand: 'Sonstige',
    outOfStock: 'Ausverkauft',
    stockCount: 'Bestand {{qty}}',
    defaultDesc: 'Vollständige Details und Inhaltsstoffe finden Sie in der Produktansicht.',
    viewInfoBtn: 'Details',
    selectedForCompare: 'Gewählt',
    maxThreeProducts: 'Max. 3',
    selectToCompare: 'Vergleichen',
    buyBtn: '+ Warenkorb',
    allCategoriesBtn: 'Alle Kategorien',
    homeBtn: 'Start',
    searchHeadingPrefix: 'Suchergebnisse:',
    catalogHeading: 'Produktkatalog',
    showingBrand: 'Marke {{brand}}',
    categorySubtitle: 'Wählen Sie eine Produktkategorie',
    defaultSubtitle: 'Wählen Sie unten Suche, Marke oder Produkt',
    searchPlaceholder: 'Produktname, Marke, Kategorie, Barcode...',
    searchAria: 'Produktname, Marke, Kategorie oder Barcode suchen',
    searchBtn: 'Suchen',
    cartSummaryBtn: 'Warenkorb ({{count}})',
    rateBtn: 'Bewerten',
    catListAria: 'Produktkategorien',
    noCategoryTitle: 'Noch keine Produkte verfügbar',
    noCategoryDesc: 'Derzeit sind keine vorrätigen Artikel im Katalog. Kehren Sie zum Start zurück oder fragen Sie das Personal.',
    backHomeBtn: 'Zurück zum Start',
    catCountProducts: '{{count}} Produkte',
    viewCatalog: 'Katalog ansehen',
    openCategoryBtn: 'Kategorie öffnen →',
    brandListHeading: 'Marken · {{cat}}',
    brandListDesc: 'Tippen Sie unten auf eine Marke, um deren Produkte anzuzeigen.',
    brandCountSummary: '{{brands}} Marken · {{products}} Produkte',
    allBrandsBtn: 'Alle Marken',
    aiTierTitle: 'Preisklassen:',
    aiTierDesc: 'Filtern Sie oben nach Gold, Platinum oder Premium.',
    notFoundTitle: 'Keine Produkte gefunden',
    notFoundDesc: 'Versuchen Sie einen anderen Suchbegriff oder kehren Sie zum Katalogmenü zurück.',
    seeAllCatBtn: 'Zurück zum Katalogmenü',
    noFilterMatchTitle: 'Keine Produkte für diese Auswahl',
    showAllCategoryProducts: 'Alle Produkte dieser Kategorie zeigen',
    backToListAria: 'Zurück zur Produktliste',
    backShort: 'Zurück',
    closeDetailAria: 'Produktdetails schließen',
    availableStock: 'Vorrätig ({{qty}} im Geschäft)',
    variantLabel: 'Variante',
    standardVal: 'Standard',
    sizeLabel: 'Größe / Inhalt',
    notAvailableYet: 'Noch nicht verfügbar',
    ageLabel: 'Altersempfehlung',
    seePackage: 'Siehe Packungshinweise',
    tierLabel: 'Preisklasse',
    storePriceTag: 'Ladenpreis',
    specsTitle: 'Inhaltsstoffe & Spezifikationen',
    compositionLabel: 'Zusammensetzung:',
    specsLabel: 'Spezifikationen:',
    infoNotAvailable: 'Informationen noch nicht verfügbar',
    benefitsTitle: 'Vorteile & Anwendungshinweise',
    benefitsLabel: 'Vorteile:',
    usageLabel: 'Anwendung:',
    reviewsTitle: 'Kundenbewertungen',
    reviewsAvg: 'Durchschnitt {{avg}} / 5 aus {{total}} Bewertungen in diesem Geschäft',
    reviewsEmpty: 'Noch keine Bewertungen für dieses Produkt. Seien Sie der Erste!',
    rateProductLabel: 'Produkt bewerten:',
    giveStarsAria: '{{stars}} Sterne geben',
    reviewAuthorPh: 'Ihr Name (optional)',
    reviewCommentPh: 'Schreiben Sie Ihre Erfahrung mit diesem Produkt...',
    reviewStoredSafe: 'Sicher für dieses Geschäft gespeichert',
    savingReview: 'Wird gespeichert...',
    submitReviewBtn: 'Bewertung senden',
    sourcePrefix: 'Quelle:',
    verifiedStoreFallback: 'Vom Geschäft bestätigte Daten',
    removeFromCompare: 'Aus Vergleich entfernen',
    selectToCompareModal: 'Zum Vergleich wählen',
    buyNowBtn: 'Jetzt kaufen',
    compareSelectedCount: '{{count}}/3 Produkte zum Vergleich gewählt',
    resetBtn: 'Zurücksetzen',
    selectMin2: 'Mind. 2 wählen',
    compareWithAi: 'MIT KI VERGLEICHEN',
    watchAdForAi: 'WERBUNG ANSEHEN · 1X KI',
    useOneTimeAi: '1X KI-FUNKTION NUTZEN',
    watchAdAiHint: '1 Video-Anzeige vollständig ansehen, um 1x KI freizuschalten',
    oneTimeAiReadyHint: '1x KI freigeschaltet · jetzt zum Starten antippen',
    menuSearchTitle: 'Suche',
    menuSearchSubtitle: 'Produktname, Marke, Kategorie oder Barcode eingeben',
    menuSearchInputPlaceholder: 'Produktname, Marke, Kategorie oder Barcode...',
    menuBrandTitle: 'Marke',
    menuBrandSubtitle: 'Kategorie wählen und Lieblingsmarke aussuchen',
    menuProductTitle: 'Produkte',
    menuProductSubtitle: 'Kategorie wählen & nach Gold, Platinum, Premium filtern',
    backToCatalogMenu: 'Katalogmenü',
    backToCategories: 'Kategorien',
    backToBrandList: 'Markenliste',
    pickCategoryForBrand: 'Kategorie wählen (Marken)',
    pickCategoryForProduct: 'Kategorie wählen (Produkte)',
    brandCountSku: '{{count}} SKUs',
    brandStartingFrom: 'Ab {{price}}',
    allProductsInCatHeading: 'Alle Produkte · {{cat}}',
    allProductsInCatDesc: 'Zeigt alle {{cat}}-Produkte aller Marken',
    skuPageInfo: 'Seite {{page}} / {{total}} ({{count}} Produkte)',
    prevPageAria: 'Vorherige Seite',
    nextPageAria: 'Nächste Seite',
    prevShort: 'Zurück',
    nextShort: 'Weiter',
    tierFilterLabel: 'Preisklasse:',
  },
  vi: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Tiết kiệm nhất)', subtitle: 'Nhóm giá tiết kiệm so với cùng danh mục' },
      PLATINUM: { shortLabel: 'Platinum (Tầm trung)', subtitle: 'Nhóm giá tầm trung cân bằng trong danh mục' },
      PREMIUM: { shortLabel: 'Premium (Cao cấp)', subtitle: 'Nhóm sản phẩm cao cấp nhất trong danh mục' },
    },
    tierNames: { ALL: 'Tất cả', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: 'Giảm {{pct}}%',
    saveAmount: 'Tiết kiệm {{amt}}',
    loadFail: 'Không thể tải sản phẩm từ bộ nhớ thiết bị.',
    reviewSaved: 'Đánh giá của bạn cho sản phẩm này đã được lưu.',
    reviewSaveFail: 'Không thể lưu đánh giá sản phẩm.',
    otherBrand: 'Khác',
    outOfStock: 'Hết hàng',
    stockCount: 'Còn {{qty}}',
    defaultDesc: 'Xem chi tiết sản phẩm để biết thành phần và hướng dẫn sử dụng đầy đủ.',
    viewInfoBtn: 'Chi tiết',
    selectedForCompare: 'Đã chọn',
    maxThreeProducts: 'Tối đa 3',
    selectToCompare: 'So sánh',
    buyBtn: '+ Giỏ hàng',
    allCategoriesBtn: 'Tất cả danh mục',
    homeBtn: 'Trang chủ',
    searchHeadingPrefix: 'Kết quả tìm kiếm:',
    catalogHeading: 'Danh mục sản phẩm',
    showingBrand: 'Thương hiệu {{brand}}',
    categorySubtitle: 'Chọn danh mục sản phẩm bạn muốn xem',
    defaultSubtitle: 'Chọn Tìm kiếm, Thương hiệu hoặc Sản phẩm bên dưới',
    searchPlaceholder: 'Tìm tên sản phẩm, hãng, danh mục, mã vạch...',
    searchAria: 'Tìm tên sản phẩm, thương hiệu, danh mục hoặc mã vạch',
    searchBtn: 'Tìm',
    cartSummaryBtn: 'Giỏ hàng ({{count}})',
    rateBtn: 'Đánh giá',
    catListAria: 'Danh sách danh mục sản phẩm',
    noCategoryTitle: 'Chưa có sản phẩm khả dụng',
    noCategoryDesc: 'Hiện chưa có sản phẩm còn hàng trong danh mục cửa hàng. Vui lòng quay lại hoặc hỏi nhân viên.',
    backHomeBtn: 'Quay lại Trang chủ',
    catCountProducts: '{{count}} sản phẩm',
    viewCatalog: 'Xem danh mục',
    openCategoryBtn: 'Mở danh mục →',
    brandListHeading: 'Thương hiệu · {{cat}}',
    brandListDesc: 'Nhấn vào một thương hiệu bên dưới để xem sản phẩm.',
    brandCountSummary: '{{brands}} Thương hiệu · {{products}} Sản phẩm',
    allBrandsBtn: 'Tất cả thương hiệu',
    aiTierTitle: 'Phân khúc giá:',
    aiTierDesc: 'Chọn Gold, Platinum hoặc Premium ở trên để lọc sản phẩm trong danh mục.',
    notFoundTitle: 'Không tìm thấy sản phẩm',
    notFoundDesc: 'Thử từ khóa khác hoặc quay lại Menu Danh mục.',
    seeAllCatBtn: 'Quay lại Menu Danh mục',
    noFilterMatchTitle: 'Không có sản phẩm phù hợp lựa chọn này',
    showAllCategoryProducts: 'Hiện tất cả sản phẩm trong danh mục',
    backToListAria: 'Quay lại danh sách sản phẩm',
    backShort: 'Quay lại',
    closeDetailAria: 'Đóng chi tiết sản phẩm',
    availableStock: 'Còn hàng ({{qty}} tại cửa hàng)',
    variantLabel: 'Phân loại',
    standardVal: 'Tiêu chuẩn',
    sizeLabel: 'Kích cỡ / Dung tích',
    notAvailableYet: 'Chưa có thông tin',
    ageLabel: 'Độ tuổi khuyên dùng',
    seePackage: 'Xem hướng dẫn trên bao bì',
    tierLabel: 'Phân khúc giá',
    storePriceTag: 'Giá cửa hàng',
    specsTitle: 'Thành phần & Thông số',
    compositionLabel: 'Thành phần / Chất liệu:',
    specsLabel: 'Thông số:',
    infoNotAvailable: 'Chưa có thông tin',
    benefitsTitle: 'Công dụng & Hướng dẫn sử dụng',
    benefitsLabel: 'Công dụng:',
    usageLabel: 'Cách dùng:',
    reviewsTitle: 'Đánh giá của khách hàng',
    reviewsAvg: 'Trung bình {{avg}} / 5 từ {{total}} đánh giá tại cửa hàng',
    reviewsEmpty: 'Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên!',
    rateProductLabel: 'Đánh giá sản phẩm:',
    giveStarsAria: 'Chấm {{stars}} sao',
    reviewAuthorPh: 'Tên của bạn (tùy chọn)',
    reviewCommentPh: 'Viết cảm nhận của bạn về sản phẩm...',
    reviewStoredSafe: 'Được lưu an toàn cho cửa hàng này',
    savingReview: 'Đang lưu...',
    submitReviewBtn: 'Gửi đánh giá',
    sourcePrefix: 'Nguồn thông tin:',
    verifiedStoreFallback: 'Dữ liệu xác thực bởi cửa hàng',
    removeFromCompare: 'Bỏ khỏi so sánh',
    selectToCompareModal: 'Chọn để so sánh',
    buyNowBtn: 'Mua ngay',
    compareSelectedCount: 'Đã chọn {{count}}/3 sản phẩm để so sánh',
    resetBtn: 'Đặt lại',
    selectMin2: 'Chọn tối thiểu 2 SP',
    compareWithAi: 'SO SÁNH BẰNG AI',
    watchAdForAi: 'XEM QUẢNG CÁO · 1 LẦN AI',
    useOneTimeAi: 'DÙNG 1 LẦN TÍNH NĂNG AI',
    watchAdAiHint: 'Xem hết 1 video quảng cáo (không bỏ qua) để mở khóa 1 lần AI',
    oneTimeAiReadyHint: 'Đã mở khóa 1 lần AI · chạm nút để dùng ngay',
    menuSearchTitle: 'Tìm kiếm',
    menuSearchSubtitle: 'Nhập tên sản phẩm, thương hiệu, danh mục hoặc mã vạch',
    menuSearchInputPlaceholder: 'Nhập tên sản phẩm, thương hiệu, mã vạch...',
    menuBrandTitle: 'Thương hiệu',
    menuBrandSubtitle: 'Chọn danh mục rồi chọn thương hiệu yêu thích',
    menuProductTitle: 'Sản phẩm',
    menuProductSubtitle: 'Chọn danh mục & lọc Gold, Platinum, Premium',
    backToCatalogMenu: 'Menu Danh mục',
    backToCategories: 'Danh sách danh mục',
    backToBrandList: 'Danh sách thương hiệu',
    pickCategoryForBrand: 'Chọn danh mục (Thương hiệu)',
    pickCategoryForProduct: 'Chọn danh mục (Sản phẩm)',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: 'Từ {{price}}',
    allProductsInCatHeading: 'Tất cả sản phẩm · {{cat}}',
    allProductsInCatDesc: 'Hiển thị toàn bộ sản phẩm {{cat}} từ mọi thương hiệu',
    skuPageInfo: 'Trang {{page}} / {{total}} ({{count}} sản phẩm)',
    prevPageAria: 'Trang trước',
    nextPageAria: 'Trang sau',
    prevShort: 'Trước',
    nextShort: 'Sau',
    tierFilterLabel: 'Lọc phân khúc:',
  },
  tl: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (Pinakamababa)', subtitle: 'Pinakamatipid na hanay sa kategoryang ito' },
      PLATINUM: { shortLabel: 'Platinum (Katamtaman)', subtitle: 'Katamtamang presyo kumpara sa mga katulad' },
      PREMIUM: { shortLabel: 'Premium (Pinakamataas)', subtitle: 'Pinakamataas na antas sa kategoryang ito' },
    },
    tierNames: { ALL: 'Lahat', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: 'Diskwento {{pct}}%',
    saveAmount: 'Makatipid {{amt}}',
    loadFail: 'Nabigong i-load ang mga produkto mula sa storage ng device.',
    reviewSaved: 'Na-save na ang iyong review para sa produktong ito.',
    reviewSaveFail: 'Nabigong i-save ang review ng produkto.',
    otherBrand: 'Iba pa',
    outOfStock: 'Ubos na',
    stockCount: 'Stock {{qty}}',
    defaultDesc: 'Tingnan ang detalye ng produkto para sa kumpletong sangkap at gabay sa paggamit.',
    viewInfoBtn: 'Detalye',
    selectedForCompare: 'Napili',
    maxThreeProducts: 'Max 3',
    selectToCompare: 'Ikumpara',
    buyBtn: '+ Cart',
    allCategoriesBtn: 'Lahat ng Kategorya',
    homeBtn: 'Home',
    searchHeadingPrefix: 'Resulta ng Paghahanap:',
    catalogHeading: 'Katalogo ng Produkto',
    showingBrand: 'Brand {{brand}}',
    categorySubtitle: 'Pumili ng kategorya ng produkto na nais tingnan',
    defaultSubtitle: 'Pumili ng Paghahanap, Brand, o Produkto sa ibaba',
    searchPlaceholder: 'Hanapin ang produkto, brand, kategorya, barcode...',
    searchAria: 'Maghanap ng pangalan ng produkto, brand, kategorya, o barcode',
    searchBtn: 'Hanapin',
    cartSummaryBtn: 'Cart ({{count}})',
    rateBtn: 'Mag-rate',
    catListAria: 'Listahan ng Kategorya ng Produkto',
    noCategoryTitle: 'Wala Pang Magagamit na Produkto',
    noCategoryDesc: 'Sa ngayon ay walang may stock sa katalogo ng tindahan. Bumalik o magtanong sa staff.',
    backHomeBtn: 'Bumalik sa Home',
    catCountProducts: '{{count}} Produkto',
    viewCatalog: 'Tingnan ang Katalogo',
    openCategoryBtn: 'Buksan ang Kategorya →',
    brandListHeading: 'Mga Brand · {{cat}}',
    brandListDesc: 'Pindutin ang isa sa mga brand sa ibaba upang makita ang mga produkto.',
    brandCountSummary: '{{brands}} Brand · {{products}} Produkto',
    allBrandsBtn: 'Lahat ng Brand',
    aiTierTitle: 'Antas ng Presyo:',
    aiTierDesc: 'Piliin ang Gold, Platinum, o Premium sa itaas upang salain ang mga produkto.',
    notFoundTitle: 'Walang nahanap na produkto',
    notFoundDesc: 'Subukan ang ibang keyword o bumalik sa Menu ng Katalogo.',
    seeAllCatBtn: 'Bumalik sa Menu ng Katalogo',
    noFilterMatchTitle: 'Walang produkto sa napiling ito',
    showAllCategoryProducts: 'Ipakita Lahat ng Produkto sa Kategorya',
    backToListAria: 'Bumalik sa listahan ng produkto',
    backShort: 'Bumalik',
    closeDetailAria: 'Isara ang detalye ng produkto',
    availableStock: 'May Stock ({{qty}} sa tindahan)',
    variantLabel: 'Uri / Variant',
    standardVal: 'Standard',
    sizeLabel: 'Sukat / Laki',
    notAvailableYet: 'Hindi pa available',
    ageLabel: 'Inirerekomendang Edad',
    seePackage: 'Tingnan ang tagubilin sa pakete',
    tierLabel: 'Antas ng Presyo',
    storePriceTag: 'Presyo sa Tindahan',
    specsTitle: 'Mga Sangkap at Detalye',
    compositionLabel: 'Komposisyon / Sangkap:',
    specsLabel: 'Mga Detalye:',
    infoNotAvailable: 'Hindi pa available ang impormasyon',
    benefitsTitle: 'Mga Benepisyo at Gabay sa Paggamit',
    benefitsLabel: 'Mga Benepisyo:',
    usageLabel: 'Paano Gamitin:',
    reviewsTitle: 'Mga Review ng Mamimili',
    reviewsAvg: 'Average {{avg}} / 5 mula sa {{total}} review sa tindahang ito',
    reviewsEmpty: 'Wala pang review para sa produktong ito. Mauna ka nang mag-review!',
    rateProductLabel: 'I-rate ang Produkto:',
    giveStarsAria: 'Magbigay ng {{stars}} bituin',
    reviewAuthorPh: 'Iyong pangalan (opsyonal)',
    reviewCommentPh: 'Isulat ang iyong karanasan sa produkto...',
    reviewStoredSafe: 'Ligtas na naka-save para sa tindahang ito',
    savingReview: 'Sine-save...',
    submitReviewBtn: 'Isumite ang Review',
    sourcePrefix: 'Pinagmulan ng impormasyon:',
    verifiedStoreFallback: 'Beripikadong datos ng tindahan',
    removeFromCompare: 'Alisin sa Paghahambing',
    selectToCompareModal: 'Piliin upang Ikumpara',
    buyNowBtn: 'Bumili Ngayon',
    compareSelectedCount: '{{count}}/3 produkto ang napili upang ikumpara',
    resetBtn: 'I-reset',
    selectMin2: 'Pumili ng Min. 2 Produkto',
    compareWithAi: 'IKUMPARA GAMIT ANG AI',
    watchAdForAi: 'MANOOD NG AD · 1X AI',
    useOneTimeAi: 'GAMITIN ANG 1X AI FEATURE',
    watchAdAiHint: 'Manood ng 1 video ad (walang skip) para mabuksan ang 1x AI',
    oneTimeAiReadyHint: 'Bukas na ang 1x AI · i-tap ang button para gamitin ngayon',
    menuSearchTitle: 'Paghahanap',
    menuSearchSubtitle: 'I-type ang pangalan ng produkto, brand, kategorya, o barcode',
    menuSearchInputPlaceholder: 'Pangalan ng produkto, brand, kategorya, o barcode...',
    menuBrandTitle: 'Brand',
    menuBrandSubtitle: 'Pumili ng kategorya pagkatapos pumili ng paboritong brand',
    menuProductTitle: 'Mga Produkto',
    menuProductSubtitle: 'Pumili ng kategorya at salain ang Gold, Platinum, Premium',
    backToCatalogMenu: 'Menu ng Katalogo',
    backToCategories: 'Listahan ng Kategorya',
    backToBrandList: 'Listahan ng Brand',
    pickCategoryForBrand: 'Pumili ng Kategorya (Brand)',
    pickCategoryForProduct: 'Pumili ng Kategorya (Produkto)',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: 'Simula {{price}}',
    allProductsInCatHeading: 'Lahat ng Produkto · {{cat}}',
    allProductsInCatDesc: 'Ipinapakita ang lahat ng produktong {{cat}} mula sa lahat ng brand',
    skuPageInfo: 'Pahina {{page}} / {{total}} ({{count}} produkto)',
    prevPageAria: 'Nakaraang pahina',
    nextPageAria: 'Susunod na pahina',
    prevShort: 'Nakaraan',
    nextShort: 'Susunod',
    tierFilterLabel: 'Salain ang Antas:',
  },
  ko: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (가장 알뜰)', subtitle: '동일 카테고리 내 가성비 실속 가격대' },
      PLATINUM: { shortLabel: 'Platinum (중간급)', subtitle: '동일 카테고리 내 균형 잡힌 중간 가격대' },
      PREMIUM: { shortLabel: 'Premium (최고급)', subtitle: '동일 카테고리 내 프리미엄 가격대' },
    },
    tierNames: { ALL: '전체', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}% 할인',
    saveAmount: '{{amt}} 절약',
    loadFail: '기기 저장소에서 상품을 불러오지 못했습니다.',
    reviewSaved: '이 상품에 대한 리뷰가 저장되었습니다.',
    reviewSaveFail: '상품 리뷰를 저장하지 못했습니다.',
    otherBrand: '기타',
    outOfStock: '품절',
    stockCount: '재고 {{qty}}',
    defaultDesc: '전체 성분 및 사용 방법은 상품 상세 정보를 확인해 주세요.',
    viewInfoBtn: '상세',
    selectedForCompare: '선택됨',
    maxThreeProducts: '최대 3개',
    selectToCompare: '비교하기',
    buyBtn: '+ 장바구니',
    allCategoriesBtn: '전체 카테고리',
    homeBtn: '홈',
    searchHeadingPrefix: '검색 결과:',
    catalogHeading: '상품 카탈로그',
    showingBrand: '브랜드 {{brand}}',
    categorySubtitle: '확인할 상품 카테고리를 선택하세요',
    defaultSubtitle: '아래에서 검색, 브랜드 또는 상품을 선택하세요',
    searchPlaceholder: '상품명, 브랜드, 카테고리, 바코드 검색...',
    searchAria: '상품명, 브랜드, 카테고리 또는 바코드 검색',
    searchBtn: '검색',
    cartSummaryBtn: '장바구니 ({{count}})',
    rateBtn: '평가하기',
    catListAria: '상품 카테고리 목록',
    noCategoryTitle: '등록된 상품이 없습니다',
    noCategoryDesc: '현재 재고가 있는 상품이 없습니다. 홈으로 돌아가거나 매장 직원에게 문의해 주세요.',
    backHomeBtn: '홈으로 돌아가기',
    catCountProducts: '{{count}}개 상품',
    viewCatalog: '카탈로그 보기',
    openCategoryBtn: '카테고리 열기 →',
    brandListHeading: '브랜드 목록 · {{cat}}',
    brandListDesc: '아래 브랜드를 누르면 해당 브랜드 상품을 볼 수 있습니다.',
    brandCountSummary: '{{brands}}개 브랜드 · {{products}}개 상품',
    allBrandsBtn: '전체 브랜드',
    aiTierTitle: '가격 등급:',
    aiTierDesc: '상단에서 Gold, Platinum, Premium으로 상품을 필터링하세요.',
    notFoundTitle: '상품을 찾을 수 없습니다',
    notFoundDesc: '다른 검색어를 입력하거나 카탈로그 메뉴로 돌아가세요.',
    seeAllCatBtn: '카탈로그 메뉴로 돌아가기',
    noFilterMatchTitle: '선택한 조건에 맞는 상품이 없습니다',
    showAllCategoryProducts: '이 카테고리의 모든 상품 보기',
    backToListAria: '상품 목록으로 돌아가기',
    backShort: '뒤로',
    closeDetailAria: '상품 상세 닫기',
    availableStock: '재고 있음 (매장 {{qty}}개)',
    variantLabel: '옵션',
    standardVal: '기본',
    sizeLabel: '규격 / 용량',
    notAvailableYet: '정보 없음',
    ageLabel: '권장 사용 연령',
    seePackage: '포장 안내 참고',
    tierLabel: '가격 등급',
    storePriceTag: '매장가',
    specsTitle: '성분 및 상세 사양',
    compositionLabel: '성분 / 원료:',
    specsLabel: '사양:',
    infoNotAvailable: '아직 정보가 없습니다',
    benefitsTitle: '효능 및 사용 방법',
    benefitsLabel: '장점/효능:',
    usageLabel: '사용 방법:',
    reviewsTitle: '고객 리뷰',
    reviewsAvg: '이 매장 리뷰 {{total}}건 평균 {{avg}} / 5점',
    reviewsEmpty: '아직 이 상품의 리뷰가 없습니다. 첫 번째 리뷰를 남겨보세요.',
    rateProductLabel: '상품 별점 주기:',
    giveStarsAria: '{{stars}}점 주기',
    reviewAuthorPh: '이름 (선택)',
    reviewCommentPh: '상품 사용 후기를 작성해 주세요...',
    reviewStoredSafe: '이 매장에 안전하게 저장됩니다',
    savingReview: '저장 중...',
    submitReviewBtn: '리뷰 등록',
    sourcePrefix: '정보 출처:',
    verifiedStoreFallback: '매장 검증 데이터',
    removeFromCompare: '비교에서 제거',
    selectToCompareModal: '비교 목록에 추가',
    buyNowBtn: '바로 구매',
    compareSelectedCount: '비교할 상품 {{count}}/3개 선택됨',
    resetBtn: '초기화',
    selectMin2: '최소 2개 선택',
    compareWithAi: 'AI로 비교하기',
    watchAdForAi: '광고 보고 · AI 1회 이용',
    useOneTimeAi: '1회 AI 기능 사용하기',
    watchAdAiHint: '건너뛰기 없는 광고 1편 시청 시 AI 1회 이용권 잠금 해제',
    oneTimeAiReadyHint: '1회 AI 잠금 해제됨 · 버튼을 눌러 바로 사용하세요',
    menuSearchTitle: '검색',
    menuSearchSubtitle: '상품명, 브랜드, 카테고리 또는 바코드를 입력하세요',
    menuSearchInputPlaceholder: '상품명, 브랜드, 카테고리, 바코드 입력...',
    menuBrandTitle: '브랜드',
    menuBrandSubtitle: '카테고리를 고른 후 원하는 브랜드를 선택하세요',
    menuProductTitle: '상품',
    menuProductSubtitle: '카테고리 선택 및 Gold, Platinum, Premium 필터링',
    backToCatalogMenu: '카탈로그 메뉴',
    backToCategories: '카테고리 목록',
    backToBrandList: '브랜드 목록',
    pickCategoryForBrand: '카테고리 선택 (브랜드 메뉴)',
    pickCategoryForProduct: '카테고리 선택 (상품 메뉴)',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: '{{price}}부터',
    allProductsInCatHeading: '전체 상품 · {{cat}}',
    allProductsInCatDesc: '{{cat}} 카테고리의 모든 브랜드 상품 표시',
    skuPageInfo: '{{page}} / {{total}} 페이지 ({{count}}개 상품)',
    prevPageAria: '이전 페이지',
    nextPageAria: '다음 페이지',
    prevShort: '이전',
    nextShort: '다음',
    tierFilterLabel: '등급 필터:',
  },
  ja: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold（最安クラス）', subtitle: '同カテゴリー内で最もお求めやすい価格帯' },
      PLATINUM: { shortLabel: 'Platinum（標準クラス）', subtitle: '同カテゴリー内でバランスに優れた中価格帯' },
      PREMIUM: { shortLabel: 'Premium（上位クラス）', subtitle: '同カテゴリー内のプレミアム価格帯' },
    },
    tierNames: { ALL: 'すべて', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: '{{pct}}%OFF',
    saveAmount: '{{amt}}お得',
    loadFail: '端末ストレージから商品を読み込めませんでした。',
    reviewSaved: 'この商品のレビューが保存されました。',
    reviewSaveFail: '商品レビューの保存に失敗しました。',
    otherBrand: 'その他',
    outOfStock: '在庫切れ',
    stockCount: '在庫 {{qty}}',
    defaultDesc: '詳しい成分や使い方は商品詳細をご覧ください。',
    viewInfoBtn: '詳細',
    selectedForCompare: '選択中',
    maxThreeProducts: '最大3件',
    selectToCompare: '比較',
    buyBtn: '+ カート',
    allCategoriesBtn: '全カテゴリー',
    homeBtn: 'ホーム',
    searchHeadingPrefix: '検索結果:',
    catalogHeading: '商品カタログ',
    showingBrand: 'ブランド {{brand}}',
    categorySubtitle: 'ご覧になりたい商品カテゴリーを選択してください',
    defaultSubtitle: '下の検索・ブランド・商品から選んでください',
    searchPlaceholder: '商品名、ブランド、カテゴリー、バーコード...',
    searchAria: '商品名、ブランド、カテゴリー、またはバーコードを検索',
    searchBtn: '検索',
    cartSummaryBtn: 'カート ({{count}})',
    rateBtn: '評価する',
    catListAria: '商品カテゴリー一覧',
    noCategoryTitle: '利用可能な商品がまだありません',
    noCategoryDesc: '現在、在庫のある商品がカタログにありません。ホームに戻るか店舗スタッフにお尋ねください。',
    backHomeBtn: 'ホームへ戻る',
    catCountProducts: '{{count}}点',
    viewCatalog: 'カタログを見る',
    openCategoryBtn: 'カテゴリーを開く →',
    brandListHeading: 'ブランド一覧 · {{cat}}',
    brandListDesc: '下のブランドをタップして商品一覧を表示します。',
    brandCountSummary: '{{brands}}ブランド · {{products}}商品',
    allBrandsBtn: '全ブランド',
    aiTierTitle: '価格帯クラス:',
    aiTierDesc: '上の Gold・Platinum・Premium でこのカテゴリーを絞り込めます。',
    notFoundTitle: '商品が見つかりません',
    notFoundDesc: '別のキーワードをお試しいただくか、カタログメニューにお戻りください。',
    seeAllCatBtn: 'カタログメニューへ戻る',
    noFilterMatchTitle: '該当する商品がありません',
    showAllCategoryProducts: 'このカテゴリーのすべての商品を表示',
    backToListAria: '商品一覧へ戻る',
    backShort: '戻る',
    closeDetailAria: '商品詳細を閉じる',
    availableStock: '在庫あり（店舗残り {{qty}}）',
    variantLabel: '種類',
    standardVal: '標準',
    sizeLabel: 'サイズ・容量',
    notAvailableYet: '未登録',
    ageLabel: '推奨対象年齢',
    seePackage: 'パッケージ表示をご確認ください',
    tierLabel: '価格帯クラス',
    storePriceTag: '店舗価格',
    specsTitle: '成分・仕様',
    compositionLabel: '成分・原材料:',
    specsLabel: '仕様:',
    infoNotAvailable: '情報はまだありません',
    benefitsTitle: '特長・使用方法',
    benefitsLabel: '特長:',
    usageLabel: '使用方法:',
    reviewsTitle: 'お客様のレビュー',
    reviewsAvg: '当店舗での評価 {{avg}} / 5（{{total}}件）',
    reviewsEmpty: 'この商品のレビューはまだありません。最初のレビューを投稿しましょう。',
    rateProductLabel: '商品を評価:',
    giveStarsAria: '{{stars}}つ星を付ける',
    reviewAuthorPh: 'お名前（任意）',
    reviewCommentPh: '商品の感想・レビューをご記入ください...',
    reviewStoredSafe: 'この店舗用に安全に保存されます',
    savingReview: '保存中...',
    submitReviewBtn: 'レビューを送信',
    sourcePrefix: '情報元:',
    verifiedStoreFallback: '店舗認証済みデータ',
    removeFromCompare: '比較から外す',
    selectToCompareModal: '比較対象に選ぶ',
    buyNowBtn: '今すぐ購入',
    compareSelectedCount: '比較用に {{count}}/3 件選択中',
    resetBtn: 'リセット',
    selectMin2: '2件以上選択',
    compareWithAi: 'AIで比較する',
    watchAdForAi: '広告視聴 · 1回AI解放',
    useOneTimeAi: '1回AI機能を使う',
    watchAdAiHint: '広告動画を1本最後まで視聴するとAI機能が1回使えます',
    oneTimeAiReadyHint: '1回AI機能が利用可能です · タップして開始',
    menuSearchTitle: '検索',
    menuSearchSubtitle: '商品名・ブランド・カテゴリー・バーコードを入力',
    menuSearchInputPlaceholder: '商品名・ブランド・カテゴリー・バーコード...',
    menuBrandTitle: 'ブランド',
    menuBrandSubtitle: 'カテゴリーを選んでからブランドを選択',
    menuProductTitle: '商品',
    menuProductSubtitle: 'カテゴリー選択＆Gold・Platinum・Premiumで絞り込み',
    backToCatalogMenu: 'カタログメニュー',
    backToCategories: 'カテゴリー一覧',
    backToBrandList: 'ブランド一覧',
    pickCategoryForBrand: 'カテゴリーを選択（ブランド別）',
    pickCategoryForProduct: 'カテゴリーを選択（商品別）',
    brandCountSku: '{{count}} SKU',
    brandStartingFrom: '{{price}}〜',
    allProductsInCatHeading: '全商品 · {{cat}}',
    allProductsInCatDesc: 'すべてのブランドの {{cat}} 商品を表示中',
    skuPageInfo: '{{page}} / {{total}} ページ（全{{count}}件）',
    prevPageAria: '前のページ',
    nextPageAria: '次のページ',
    prevShort: '前へ',
    nextShort: '次へ',
    tierFilterLabel: 'クラス絞り込み:',
  },
  ar: {
    tierMeta: {
      GOLD: { shortLabel: 'Gold (الأوفر)', subtitle: 'الفئة الاقتصادية مقارنةً بنظيراتها في هذا القسم' },
      PLATINUM: { shortLabel: 'Platinum (متوسطة)', subtitle: 'الفئة المتوسطة المتوازنة في هذا القسم' },
      PREMIUM: { shortLabel: 'Premium (ممتازة)', subtitle: 'الفئة العليا في هذا القسم' },
    },
    tierNames: { ALL: 'الكل', GOLD: 'Gold', PLATINUM: 'Platinum', PREMIUM: 'Premium' },
    discountPct: 'خصم {{pct}}%',
    saveAmount: 'وفّر {{amt}}',
    loadFail: 'فشل تحميل المنتجات من ذاكرة الجهاز.',
    reviewSaved: 'تم حفظ مراجعتك لهذا المنتج بنجاح.',
    reviewSaveFail: 'فشل حفظ مراجعة المنتج.',
    otherBrand: 'أخرى',
    outOfStock: 'نفد',
    stockCount: 'المخزون {{qty}}',
    defaultDesc: 'راجع تفاصيل المنتج للاطلاع على المكونات وتعليمات الاستخدام الكاملة.',
    viewInfoBtn: 'التفاصيل',
    selectedForCompare: 'مختار',
    maxThreeProducts: 'الحد 3',
    selectToCompare: 'قارن',
    buyBtn: '+ السلة',
    allCategoriesBtn: 'جميع الفئات',
    homeBtn: 'الرئيسية',
    searchHeadingPrefix: 'نتائج البحث:',
    catalogHeading: 'كتالوج المنتجات',
    showingBrand: 'العلامة {{brand}}',
    categorySubtitle: 'اختر فئة المنتجات التي ترغب في تصفحها',
    defaultSubtitle: 'اختر البحث أو العلامة التجارية أو المنتجات أدناه',
    searchPlaceholder: 'ابحث باسم المنتج أو العلامة أو الفئة أو الباركود...',
    searchAria: 'ابحث باسم المنتج أو العلامة التجارية أو الفئة أو الباركود',
    searchBtn: 'بحث',
    cartSummaryBtn: 'السلة ({{count}})',
    rateBtn: 'قيّم التطبيق',
    catListAria: 'قائمة فئات المنتجات',
    noCategoryTitle: 'لا توجد منتجات متاحة بعد',
    noCategoryDesc: 'لا توجد منتجات متوفرة في المخزون حاليًا. عد إلى الرئيسية أو اسأل موظفي المتجر.',
    backHomeBtn: 'العودة للرئيسية',
    catCountProducts: '{{count}} منتجات',
    viewCatalog: 'عرض الكتالوج',
    openCategoryBtn: 'فتح الفئة ←',
    brandListHeading: 'العلامات التجارية · {{cat}}',
    brandListDesc: 'اضغط على أي علامة تجارية أدناه لعرض منتجاتها.',
    brandCountSummary: '{{brands}} علامات · {{products}} منتجات',
    allBrandsBtn: 'كل العلامات',
    aiTierTitle: 'فئات الأسعار:',
    aiTierDesc: 'اختر Gold أو Platinum أو Premium أعلاه لتصفية منتجات هذه الفئة.',
    notFoundTitle: 'لم يتم العثور على منتجات',
    notFoundDesc: 'جرّب كلمة بحث أخرى أو عد إلى قائمة الكتالوج.',
    seeAllCatBtn: 'العودة لقائمة الكتالوج',
    noFilterMatchTitle: 'لا توجد منتجات مطابقة لهذا الاختيار',
    showAllCategoryProducts: 'عرض كل منتجات هذه الفئة',
    backToListAria: 'العودة لقائمة المنتجات',
    backShort: 'رجوع',
    closeDetailAria: 'إغلاق تفاصيل المنتج',
    availableStock: 'متوفر ({{qty}} في المتجر)',
    variantLabel: 'النوع',
    standardVal: 'قياسي',
    sizeLabel: 'الحجم / السعة',
    notAvailableYet: 'غير متوفر بعد',
    ageLabel: 'العمر الموصى به',
    seePackage: 'راجع تعليمات العبوة',
    tierLabel: 'فئة السعر',
    storePriceTag: 'سعر المتجر',
    specsTitle: 'المكونات والمواصفات',
    compositionLabel: 'التركيب / المكونات:',
    specsLabel: 'المواصفات:',
    infoNotAvailable: 'المعلومات غير متوفرة بعد',
    benefitsTitle: 'الفوائد وإرشادات الاستخدام',
    benefitsLabel: 'الفوائد:',
    usageLabel: 'طريقة الاستخدام:',
    reviewsTitle: 'تقييمات العملاء',
    reviewsAvg: 'متوسط {{avg}} / 5 من {{total}} تقييم في هذا المتجر',
    reviewsEmpty: 'لا توجد مراجعات لهذا المنتج بعد. كن أول من يكتب مراجعة.',
    rateProductLabel: 'قيّم المنتج:',
    giveStarsAria: 'أعطِ {{stars}} نجوم',
    reviewAuthorPh: 'اسمك (اختياري)',
    reviewCommentPh: 'اكتب تجربتك مع المنتج...',
    reviewStoredSafe: 'محفوظ بأمان لهذا المتجر',
    savingReview: 'جارٍ الحفظ...',
    submitReviewBtn: 'إرسال المراجعة',
    sourcePrefix: 'مصدر المعلومات:',
    verifiedStoreFallback: 'بيانات موثقة من المتجر',
    removeFromCompare: 'إزالة من المقارنة',
    selectToCompareModal: 'اختر للمقارنة',
    buyNowBtn: 'اشترِ الآن',
    compareSelectedCount: 'تم اختيار {{count}}/3 منتجات للمقارنة',
    resetBtn: 'إعادة ضبط',
    selectMin2: 'اختر منتجين على الأقل',
    compareWithAi: 'مقارنة بالذكاء الاصطناعي',
    watchAdForAi: 'شاهد إعلانًا · 1x ميزة AI',
    useOneTimeAi: 'استخدام 1x ميزة AI',
    watchAdAiHint: 'شاهد إعلان فيديو كامل لفتح استخدام واحد لميزة الذكاء الاصطناعي',
    oneTimeAiReadyHint: 'تم فتح استخدام واحد للذكاء الاصطناعي · اضغط للتشغيل الآن',
    menuSearchTitle: 'بحث',
    menuSearchSubtitle: 'اكتب اسم المنتج أو العلامة أو الفئة أو الباركود',
    menuSearchInputPlaceholder: 'اكتب اسم المنتج أو العلامة أو الفئة أو الباركود...',
    menuBrandTitle: 'العلامة التجارية',
    menuBrandSubtitle: 'اختر الفئة ثم اختر العلامة المفضلة',
    menuProductTitle: 'المنتجات',
    menuProductSubtitle: 'اختر الفئة وصفِّ حسب Gold وPlatinum وPremium',
    backToCatalogMenu: 'قائمة الكتالوج',
    backToCategories: 'قائمة الفئات',
    backToBrandList: 'قائمة العلامات',
    pickCategoryForBrand: 'اختر فئة المنتج (العلامات)',
    pickCategoryForProduct: 'اختر فئة المنتج (المنتجات)',
    brandCountSku: '{{count}} صنف',
    brandStartingFrom: 'يبدأ من {{price}}',
    allProductsInCatHeading: 'جميع المنتجات · {{cat}}',
    allProductsInCatDesc: 'عرض جميع منتجات {{cat}} من كل العلامات التجارية',
    skuPageInfo: 'صفحة {{page}} / {{total}} ({{count}} منتجات)',
    prevPageAria: 'الصفحة السابقة',
    nextPageAria: 'الصفحة التالية',
    prevShort: 'السابق',
    nextShort: 'التالي',
    tierFilterLabel: 'تصفية الفئة:',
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
    border: 'border-slate-200/90 hover:border-sky-300',
    shadow: 'shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.09)]',
  },
  {
    border: 'border-slate-200/90 hover:border-teal-300',
    shadow: 'shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.09)]',
  },
  {
    border: 'border-slate-200/90 hover:border-amber-300',
    shadow: 'shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.09)]',
  },
  {
    border: 'border-slate-200/90 hover:border-purple-300',
    shadow: 'shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.09)]',
  },
];

const QUICK_SEARCH_TAGS: Array<{ key: string; label: string; kind: 'trend' | 'bottle' | 'soap' }> = [
  { key: 'popok', label: 'Popok', kind: 'trend' },
  { key: 'susu-formula', label: 'Susu Formula', kind: 'bottle' },
  { key: 'sabun-baby', label: 'Sabun Baby', kind: 'soap' },
];

const FEATURED_FALLBACK_BRANDS: Array<{
  key: string;
  label: string;
  bgClass: string;
  accentText: string;
  subText?: string;
}> = [
  {
    key: 'philips avent',
    label: 'Philips Avent',
    bgClass: 'bg-white border-slate-200/90',
    accentText: 'text-[#0B5ED7]',
    subText: 'PHILIPS',
  },
  {
    key: 'mamypoko',
    label: 'MamyPoko',
    bgClass: 'bg-[#FFF9DB] border-[#FDE68A]',
    accentText: 'text-[#0284C7]',
    subText: 'Pants',
  },
  {
    key: 'zwitsal',
    label: 'Zwitsal',
    bgClass: 'bg-[#FEF3C7] border-[#FCD34D]',
    accentText: 'text-[#B45309]',
    subText: 'Baby Care',
  },
  {
    key: 'pigeon',
    label: 'Pigeon',
    bgClass: 'bg-white border-rose-200/80',
    accentText: 'text-[#E11D48]',
    subText: 'Baby',
  },
];

const VISUAL_CATEGORY_THEMES = [
  {
    cardClass: 'bg-[#FFF4E8] border-[#FAD7B5] hover:border-[#F5B97F] text-[#7C2D12]',
    activeRing: 'ring-2 ring-[#F97316]/30 border-[#F97316]',
    iconKind: 'baby' as const,
  },
  {
    cardClass: 'bg-[#EAF4FF] border-[#BDD9F7] hover:border-[#93C5FD] text-[#0F4C81]',
    activeRing: 'ring-2 ring-[#0284C7]/30 border-[#0284C7]',
    iconKind: 'bottle' as const,
  },
  {
    cardClass: 'bg-[#E8F8F4] border-[#B2E3D7] hover:border-[#5EEAD4] text-[#0F766E]',
    activeRing: 'ring-2 ring-[#14B8A6]/30 border-[#14B8A6]',
    iconKind: 'diaper' as const,
  },
  {
    cardClass: 'bg-[#F4ECFF] border-[#D9C2F5] hover:border-[#C084FC] text-[#6B21A8]',
    activeRing: 'ring-2 ring-[#9333EA]/30 border-[#9333EA]',
    iconKind: 'toys' as const,
  },
];

const FALLBACK_VISUAL_CATEGORIES: Array<{
  slug: string;
  label: string;
  searchQuery: string;
  themeIdx: number;
}> = [
  { slug: 'perlengkapan-baby', label: 'Perlengkapan Baby', searchQuery: 'Baby', themeIdx: 0 },
  { slug: 'susu-nutrisi', label: 'Susu & Nutrisi', searchQuery: 'Susu', themeIdx: 1 },
  { slug: 'popok-perawatan', label: 'Popok & Perawatan', searchQuery: 'Popok', themeIdx: 2 },
  { slug: 'mainan-edukasi', label: 'Mainan & Edukasi', searchQuery: 'Mainan', themeIdx: 3 },
];

function resolveVisualCategoryThemeIndex(labelOrSlug: string, fallbackIdx: number): number {
  const lower = String(labelOrSlug || '').toLowerCase();
  if (
    lower.includes('susu') ||
    lower.includes('nutrisi') ||
    lower.includes('formula') ||
    lower.includes('makan') ||
    lower.includes('botol') ||
    lower.includes('minum')
  ) {
    return 1;
  }
  if (
    lower.includes('popok') ||
    lower.includes('diaper') ||
    lower.includes('sabun') ||
    lower.includes('perawatan') ||
    lower.includes('mandi') ||
    lower.includes('tisu') ||
    lower.includes('telon')
  ) {
    return 2;
  }
  if (
    lower.includes('mainan') ||
    lower.includes('edukasi') ||
    lower.includes('toy') ||
    lower.includes('buku')
  ) {
    return 3;
  }
  if (
    lower.includes('perlengkapan') ||
    lower.includes('baby') ||
    lower.includes('bayi') ||
    lower.includes('pakaian') ||
    lower.includes('baju')
  ) {
    return 0;
  }
  return fallbackIdx % VISUAL_CATEGORY_THEMES.length;
}

const CatalogCategoryArtwork: React.FC<{
  kind: 'baby' | 'bottle' | 'diaper' | 'toys';
  className?: string;
}> = ({ kind, className = 'w-9 h-9 sm:w-11 sm:h-11' }) => {
  if (kind === 'baby') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="11" cy="24" r="3.5" fill="#FBD3B6" stroke="#C27D52" strokeWidth="1.8" />
        <circle cx="37" cy="24" r="3.5" fill="#FBD3B6" stroke="#C27D52" strokeWidth="1.8" />
        <circle cx="24" cy="25" r="13" fill="#FDE4CF" stroke="#C27D52" strokeWidth="1.8" />
        <path
          d="M20.5 12.2c1.2-2.6 4.4-3.2 5.7-1.1 1.1 1.8-.8 3.6-2.8 3.1"
          stroke="#C27D52"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="19" cy="24" r="1.6" fill="#7C2D12" />
        <circle cx="29" cy="24" r="1.6" fill="#7C2D12" />
        <circle cx="15.8" cy="27.2" r="2" fill="#FDA4AF" fillOpacity="0.65" />
        <circle cx="32.2" cy="27.2" r="2" fill="#FDA4AF" fillOpacity="0.65" />
        <path
          d="M20.5 29.2c1.2 1.6 5.8 1.6 7 0"
          stroke="#7C2D12"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'bottle') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <g transform="rotate(32 24 24)">
          <path
            d="M21 8.5c0-1.6 1.3-3 3-3s3 1.4 3 3v3h-6v-3Z"
            fill="#FDE68A"
            stroke="#3B82F6"
            strokeWidth="1.7"
          />
          <rect
            x="18.5"
            y="11.5"
            width="11"
            height="4"
            rx="1.8"
            fill="#93C5FD"
            stroke="#1D4ED8"
            strokeWidth="1.7"
          />
          <rect
            x="17"
            y="15.5"
            width="14"
            height="23"
            rx="4.5"
            fill="#FFFFFF"
            stroke="#2563EB"
            strokeWidth="1.8"
          />
          <path
            d="M18 25h12v9a3.5 3.5 0 0 1-3.5 3.5h-5A3.5 3.5 0 0 1 18 34v-9Z"
            fill="#DBEAFE"
          />
          <path d="M21 20.5h3.5M21 24.5h4.5M21 28.5h3.5" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (kind === 'diaper') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path
          d="M10 15h28v7c0 9-5.5 14-14 14s-14-5-14-14v-7Z"
          fill="#FFFFFF"
          stroke="#0F766E"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="10" y="15" width="28" height="5" rx="1.5" fill="#99F6E4" stroke="#0F766E" strokeWidth="1.6" />
        <path
          d="M10 22c5.5.8 9.2 5.2 10 13.4M38 22c-5.5.8-9.2 5.2-10 13.4"
          stroke="#14B8A6"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <rect x="12.5" y="16.5" width="4" height="2" rx="1" fill="#0F766E" />
        <rect x="31.5" y="16.5" width="4" height="2" rx="1" fill="#0F766E" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="17" y="10" width="14" height="14" rx="3" fill="#FDE68A" stroke="#9333EA" strokeWidth="1.7" />
      <text x="24" y="20" textAnchor="middle" fill="#9333EA" fontSize="9" fontWeight="800">
        A
      </text>
      <rect x="9.5" y="24" width="14" height="14" rx="3" fill="#DDD6FE" stroke="#7E22CE" strokeWidth="1.7" />
      <text x="16.5" y="34" textAnchor="middle" fill="#6B21A8" fontSize="9" fontWeight="800">
        B
      </text>
      <rect x="24.5" y="24" width="14" height="14" rx="3" fill="#FBCFE8" stroke="#BE185D" strokeWidth="1.7" />
      <text x="31.5" y="34" textAnchor="middle" fill="#9D174D" fontSize="9" fontWeight="800">
        C
      </text>
    </svg>
  );
};

const QuickTagMiniIcon: React.FC<{ kind: 'trend' | 'bottle' | 'soap' }> = ({ kind }) => {
  if (kind === 'trend') {
    return <TrendingUp className="w-3.5 h-3.5 text-[#0D9488] shrink-0" strokeWidth={2.2} />;
  }
  if (kind === 'bottle') {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
        <rect x="7" y="3" width="6" height="2.5" rx="1" fill="#93C5FD" stroke="#2563EB" strokeWidth="1.3" />
        <rect x="6" y="6" width="8" height="11" rx="2.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.3" />
        <path d="M8 10h4M8 13h3" stroke="#3B82F6" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
      <rect x="4" y="8" width="12" height="8" rx="4" fill="#FCE7F3" stroke="#DB2777" strokeWidth="1.3" />
      <circle cx="14.5" cy="5.5" r="2" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.1" />
      <circle cx="10.5" cy="4.2" r="1.3" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1" />
    </svg>
  );
};

function getBrandTilePalette(brandLabel: string, idx: number): {
  bgClass: string;
  accentText: string;
} {
  const lower = brandLabel.toLowerCase();
  const known = FEATURED_FALLBACK_BRANDS.find((b) => lower.includes(b.key) || b.key.includes(lower));
  if (known) {
    return { bgClass: known.bgClass, accentText: known.accentText };
  }
  const presets = [
    { bgClass: 'bg-white border-slate-200/90', accentText: 'text-[#0B5ED7]' },
    { bgClass: 'bg-[#FFF9DB] border-[#FDE68A]', accentText: 'text-[#0284C7]' },
    { bgClass: 'bg-[#FEF3C7] border-[#FCD34D]', accentText: 'text-[#B45309]' },
    { bgClass: 'bg-white border-rose-200/80', accentText: 'text-[#9E1B24]' },
    { bgClass: 'bg-[#EFF6FF] border-[#BFDBFE]', accentText: 'text-[#1D4ED8]' },
  ];
  return presets[idx % presets.length];
}

function withFallbackTiers(list: ProductRecord[]): ProductRecord[] {
  if (list.length === 0) return [];
  const sorted = [...list].sort((a, b) => a.storePrice - b.storePrice || a.id - b.id);
  const min = sorted[0].storePrice;
  const max = sorted[sorted.length - 1].storePrice;
  const span = max - min;

  const tierMap = new Map<number, PriceTier>();
  sorted.forEach((item, idx) => {
    let tier = item.priceTier;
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
  cartCount,
  onBuyProduct,
  onOpenCheckout,
  onOpenRating,
  onBackHome,
}) => {
  const { language, getCategoryName, tr } = useI18n();
  const copy = CATALOG_COPY[language] || CATALOG_COPY.id;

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

    let unsubCategories: () => void = () => {};
    if (isFirebaseConfigured) {
      let initialized = false;
      unsubCategories = subscribeStoreCategoriesInFirestore(store.id, (cats) => {
        if (!initialized) {
          initialized = true;
          return;
        }
        void dataRepository.syncCategoriesSnapshot(store.id, cats).catch(() => {});
        setSyncNonce((n) => n + 1);
      });
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
      unsubCategories();
    };
  }, [store.id]);

  // Reset pagination whenever filters/views change
  useEffect(() => {
    setSkuPage(1);
  }, [menuMode, activeCategory, selectedBrand, tierFilter, activeSearchQuery, searchInput]);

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
      } catch (err: unknown) {
        if (!cancelled) {
          setVisibleCategories([]);
          setAllShowcaseProducts([]);
          setErrorMsg(tr(toFriendlyErrorMessage(err, copy.loadFail)));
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
    void loadReviews().catch(() => {});
    let unsubReviews: () => void = () => {};
    if (isFirebaseConfigured) {
      unsubReviews = subscribeStoreReviewsInFirestore(store.id, () => {
        void loadReviews().catch(() => {});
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
  }, [store.id, detailProduct]);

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
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(tr(toFriendlyErrorMessage(err, copy.loadFail)));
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
    } catch (err: unknown) {
      setReviewNotice(tr(toFriendlyErrorMessage(err, copy.reviewSaveFail)));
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

  const categoryBySlug = useMemo(() => {
    const map = new Map<string, StoreCategoryRecord>();
    for (const c of visibleCategories) {
      map.set(String(c.slug || '').toLowerCase(), c);
    }
    return map;
  }, [visibleCategories]);

  const resolveCatalogCategoryLabel = (slug: string | null | undefined): string => {
    const clean = String(slug || '').trim().toLowerCase();
    if (!clean) return '';
    const matched = categoryBySlug.get(clean);
    return getCategoryName(clean, matched?.name || resolveCategoryName(clean, visibleCategories) || clean);
  };

  // Base products for active view (search results or selected category)
  const baseShowcaseProducts = useMemo(() => {
    if (hasSearchTerm) {
      const source = activeSearchQuery ? products : allShowcaseProducts;
      const q = (activeSearchQuery || searchInput).trim().toLowerCase();
      if (!q) return source;
      return source.filter((p) => {
        const cleanSlug = String(p.categorySlug || '').trim().toLowerCase();
        const matchedCat = categoryBySlug.get(cleanSlug);
        const catName = getCategoryName(
          cleanSlug,
          matchedCat?.name || resolveCategoryName(cleanSlug, visibleCategories) || ''
        ).toLowerCase();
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
  }, [
    hasSearchTerm,
    activeSearchQuery,
    searchInput,
    activeCategory,
    products,
    allShowcaseProducts,
    categoryBySlug,
    visibleCategories,
    getCategoryName,
  ]);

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
          : baseShowcaseProducts.filter((p) => p.priceTier === t.key);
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

  // All brands across the store for the Home horizontal brand carousel
  const allStoreBrandCards = useMemo(() => {
    const brands = extractBrandsFromProducts(allShowcaseProducts);
    return brands.map((b) => {
      const matching = allShowcaseProducts.filter(
        (p) => ((p.brand || '').trim() || copy.otherBrand).toLowerCase() === b.key
      );
      const samplePhoto = matching.find((p) => p.primaryPhotoUrl?.trim())?.primaryPhotoUrl?.trim();
      const firstCategorySlug = matching[0]?.categorySlug || 'lainnya';
      return {
        ...b,
        samplePhotoUrl: samplePhoto,
        categorySlug: firstCategorySlug,
      };
    });
  }, [allShowcaseProducts, copy.otherBrand]);

  // Final filtered SKUs for display (supports Home quick filters + Search + Brand + Product views)
  const displayedProducts = useMemo(() => {
    return baseShowcaseProducts.filter((p) => {
      if (!hasSearchTerm && (menuMode === 'brand' || menuMode === 'home') && selectedBrand !== 'ALL') {
        const brandKey = ((p.brand || '').trim() || copy.otherBrand).toLowerCase();
        if (brandKey !== selectedBrand.toLowerCase()) return false;
      }
      if (!hasSearchTerm && (menuMode === 'product' || menuMode === 'home') && tierFilter !== 'ALL') {
        const t = p.priceTier;
        if (t !== tierFilter) return false;
      }
      return true;
    });
  }, [baseShowcaseProducts, hasSearchTerm, menuMode, selectedBrand, tierFilter, copy.otherBrand]);

  const totalSkuPages = Math.max(1, Math.ceil(displayedProducts.length / SKU_PER_PAGE));
  const safeSkuPage = Math.min(skuPage, totalSkuPages);
  const paginatedProducts = useMemo(() => {
    const start = (safeSkuPage - 1) * SKU_PER_PAGE;
    return displayedProducts.slice(start, start + SKU_PER_PAGE);
  }, [displayedProducts, safeSkuPage]);

  // Modern e-commerce 2-column product card with clean photo, quick (+) add button, and crisp pricing
  const renderProductCard = (product: ProductRecord, cardIdx = 0) => {
    const outOfStock = product.stockQty <= 0;
    const effectiveTier = product.priceTier;
    const discountLabel = formatDiscountSummary(product, copy);
    const theme = PASTEL_CARD_THEMES[cardIdx % PASTEL_CARD_THEMES.length];

    return (
      <article
        key={product.id}
        className={`group relative h-full flex flex-col justify-between bg-white rounded-2xl border transition-all duration-200 overflow-hidden hover:-translate-y-0.5 animate-pastel-enter ${theme.border} ${theme.shadow}`}
      >
        <div className="flex-1 flex flex-col">
          {/* Clean Product Media Surface + Quick (+) Add Button */}
          <div className="relative p-2 sm:p-2.5 pb-0">
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenDetail(product)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenDetail(product);
                }
              }}
              aria-label={`${copy.viewInfoBtn} ${product.name}`}
              className="relative aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-[#F8FAFC] border border-slate-100 cursor-pointer"
            >
              <ProductVisual
                categorySlug={product.categorySlug}
                photoUrl={product.primaryPhotoUrl}
                alt={`${product.brand} ${product.name}`}
                fit="contain"
                className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={(e) => {
                e.stopPropagation();
                onBuyProduct(product);
              }}
              aria-label={`${copy.buyBtn} ${product.name}`}
              title={outOfStock ? copy.outOfStock : copy.buyBtn}
              className="absolute top-3.5 right-3.5 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 hover:bg-[#9E1B24] border border-slate-200/90 hover:border-[#9E1B24] text-[#334155] hover:text-white disabled:bg-slate-100 disabled:text-slate-300 disabled:border-slate-200 flex items-center justify-center shadow-[0_4px_12px_rgba(15,23,42,0.1)] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.4} />
            </button>
          </div>

          {/* Clean Product Typography */}
          <button
            type="button"
            onClick={() => handleOpenDetail(product)}
            className="w-full text-left px-3 sm:px-3.5 pt-2.5 pb-2 space-y-1 flex-1 flex flex-col cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] text-[#64748B] leading-tight">
              <span className="font-semibold text-[#0284C7] truncate">
                {product.brand}
                {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
              </span>
              {effectiveTier && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#64748B] shrink-0">
                  <TierBadgeIcon tier={effectiveTier} className="w-3 h-3 shrink-0" />
                  <span>{effectiveTier}</span>
                </span>
              )}
            </div>

            <h3 className="font-display text-xs sm:text-sm font-bold text-[#1E293B] leading-snug line-clamp-2 break-words">
              {product.name}
            </h3>

            {product.variant && (
              <p className="text-[11px] text-[#64748B] truncate leading-snug">
                {product.variant}
              </p>
            )}
          </button>
        </div>

        {/* Clean Price & Quick Stock Footer */}
        <div className="px-3 sm:px-3.5 pb-3 pt-1.5 flex items-end justify-between gap-1.5">
          <div className="min-w-0">
            {discountLabel && product.originalPrice && (
              <div className="flex flex-wrap items-center gap-1 mb-0.5">
                <span className="font-mono text-[10px] text-slate-400 line-through tabular-nums">
                  {formatRupiah(product.originalPrice)}
                </span>
                <span className="text-[10px] font-bold text-rose-600">{discountLabel}</span>
              </div>
            )}
            <p className="font-mono text-sm sm:text-base font-extrabold text-[#1E293B] tabular-nums leading-tight">
              {formatRupiah(product.storePrice)}
            </p>
          </div>
          <span
            className={`text-[10px] sm:text-[11px] font-semibold shrink-0 ${
              outOfStock ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {outOfStock ? copy.outOfStock : copy.stockCount.replace('{{qty}}', String(product.stockQty))}
          </span>
        </div>
      </article>
    );
  };

  // Renders clean 2-column (mobile) / 3-column (sm) / 4-column (lg) paginated product grid
  const renderPaginatedSkuGrid = () => {
    if (isLoadingView) {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white rounded-2xl border border-slate-200/80 h-56 sm:h-64 animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (errorMsg) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-rose-800 text-sm">
          {errorMsg}
        </div>
      );
    }

    if (displayedProducts.length === 0) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-7 sm:p-9 text-center shadow-[0_6px_20px_rgba(15,23,42,0.05)] space-y-3.5">
          <p className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
            {hasSearchTerm ? copy.notFoundTitle : copy.noFilterMatchTitle}
          </p>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">{copy.notFoundDesc}</p>
          {(menuMode === 'product' || menuMode === 'home') && (tierFilter !== 'ALL' || selectedBrand !== 'ALL') ? (
            <button
              type="button"
              onClick={() => {
                setTierFilter('ALL');
                setSelectedBrand('ALL');
                setSkuPage(1);
              }}
              className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#0284C7] to-[#14B8A6] text-white font-display font-bold text-xs sm:text-sm cursor-pointer shadow-xs transition-all hover:brightness-[1.04]"
            >
              {copy.showAllCategoryProducts}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetToHomeMenu}
              className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#0284C7] to-[#14B8A6] text-white font-display font-bold text-xs sm:text-sm cursor-pointer shadow-xs transition-all hover:brightness-[1.04]"
            >
              {copy.seeAllCatBtn}
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {paginatedProducts.map((product, idx) => renderProductCard(product, idx))}
        </div>

        {/* Arrow Page Navigation when more than 6 SKUs */}
        {displayedProducts.length > SKU_PER_PAGE && (
          <nav
            aria-label="Navigasi Halaman Produk"
            className="bg-white rounded-2xl border border-slate-200/90 px-3.5 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_4px_16px_rgba(15,23,42,0.04)]"
          >
            <button
              type="button"
              disabled={safeSkuPage <= 1}
              onClick={() => setSkuPage((p) => Math.max(1, p - 1))}
              aria-label={copy.prevPageAria}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] hover:bg-sky-50 hover:border-sky-300 disabled:bg-slate-50 disabled:border-slate-100 disabled:text-slate-300 text-[#0F4C81] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>{copy.prevShort}</span>
            </button>

            <span className="text-xs sm:text-sm font-bold text-[#334155] text-center tabular-nums">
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
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] hover:bg-sky-50 hover:border-sky-300 disabled:bg-slate-50 disabled:border-slate-100 disabled:text-slate-300 text-[#0F4C81] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1 transition-all cursor-pointer disabled:cursor-not-allowed"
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
                    fit="contain"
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
      ? `${resolveCatalogCategoryLabel(activeCategory)} · ${selectedBrand}`
      : activeCategory
        ? resolveCatalogCategoryLabel(activeCategory)
        : menuMode === 'brand'
          ? copy.menuBrandTitle
          : menuMode === 'product'
            ? copy.menuProductTitle
            : copy.catalogHeading;

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-20 sm:pb-24 space-y-4 sm:space-y-5 overflow-x-clip">
      {/* 1. COMPACT MODERN CATALOG HEADER & QUICK ACTION PILLS */}
      <section className="bg-white rounded-2xl border border-slate-200/85 p-3.5 sm:p-5 shadow-[0_6px_22px_rgba(15,23,42,0.05)] space-y-3 animate-pastel-enter">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            aria-label={copy.homeBtn}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-[#1E293B] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
          >
            <ArrowLeft className="w-4 h-4 text-[#334155] shrink-0" strokeWidth={2.2} />
            <span>{copy.homeBtn}</span>
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] leading-tight truncate">
              {currentHeading}
            </h1>
            <p className="text-[11px] sm:text-xs text-[#64748B] leading-snug truncate mt-0.5">
              {store.name} ·{' '}
              {isHomeMenuView
                ? copy.defaultSubtitle
                : activeCategory
                  ? resolveCatalogCategoryLabel(activeCategory)
                  : copy.categorySubtitle}
            </p>
          </div>
        </div>

        {/* Horizontal Quick Action Pills: Keranjang & Beri Penilaian */}
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (cartCount > 0) onOpenCheckout();
            }}
            disabled={cartCount === 0}
            className={`min-h-[42px] px-3.5 sm:px-5 py-2 rounded-full border text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              cartCount > 0
                ? 'bg-[#EBF5FF] hover:bg-[#DBEAFE] border-[#93C5FD] text-[#0F4C81] cursor-pointer shadow-[0_3px_10px_rgba(59,130,246,0.12)]'
                : 'bg-[#F0F7FF] border-[#CFE3FA] text-[#1E4B7A] opacity-90 cursor-not-allowed'
            }`}
          >
            <ShoppingCart className="w-4 h-4 shrink-0 text-[#0284C7]" strokeWidth={2} />
            <span className="truncate tabular-nums">
              {copy.cartSummaryBtn.replace('{{count}}', String(cartCount))}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenRating}
            className="min-h-[42px] px-3.5 sm:px-5 py-2 rounded-full bg-[#FFF7DB] hover:bg-[#FEF0C3] border border-[#F5CF74] text-[#78350F] text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-[0_3px_10px_rgba(245,158,11,0.1)]"
          >
            <Star className="w-4 h-4 text-[#D97706] fill-[#F59E0B] shrink-0" strokeWidth={2} />
            <span className="truncate">{copy.rateBtn}</span>
          </button>
        </div>

        {/* Sub-navigation bar only when inside a sub-menu or searching */}
        {!isHomeMenuView && (
          <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetToHomeMenu}
                className="min-h-[36px] px-3 py-1 rounded-full bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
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
                  className="min-h-[36px] px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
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
                  className="min-h-[36px] px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#92400E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.backToBrandList}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5 flex-1 sm:flex-initial">
                <div className="relative min-w-[150px] sm:w-56 flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className="w-full min-h-[36px] pl-8 pr-7 py-1 rounded-full bg-[#F8FAFC] border border-slate-200 text-xs text-[#1E293B] placeholder:text-slate-400 focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  />
                  {(searchInput || activeSearchQuery) && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Reset"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-[#1E293B] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="min-h-[36px] px-3.5 py-1 rounded-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#14B8A6] hover:brightness-[1.04] text-white text-xs font-bold cursor-pointer shrink-0 shadow-xs"
                >
                  {copy.searchBtn}
                </button>
              </form>

              <button
                type="button"
                onClick={() => handleOpenMenu('brand')}
                className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  !hasSearchTerm && menuMode === 'brand'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-white border-slate-200 text-[#334155] hover:bg-slate-50'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.menuBrandTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenMenu('product')}
                className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  !hasSearchTerm && menuMode === 'product'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-white border-slate-200 text-[#334155] hover:bg-slate-50'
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
      {/* VIEW 1: MODERN E-COMMERCE CATALOG HOME                                */}
      {/* 1. Modern Search + Quick Tags | 2. Brand Carousel | 3. Category Grid  */}
      {/* + Horizontal Tier Pills | 4. Clean 2-Column Product Preview Grid      */}
      {/* ===================================================================== */}
      {isHomeMenuView && (
        <section aria-label={copy.catalogHeading} className="space-y-5">
          {allShowcaseProducts.length === 0 && !showcaseLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center shadow-[0_6px_22px_rgba(15,23,42,0.05)] space-y-3 animate-pastel-enter">
              <p className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.noCategoryTitle}
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">{copy.noCategoryDesc}</p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#0284C7] to-[#14B8A6] text-white font-display font-bold text-sm cursor-pointer shadow-xs transition-all hover:brightness-[1.04]"
              >
                {copy.backHomeBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* SECTION 1: MODERN SEARCH BAR + POPULAR QUICK SEARCH CHIPS */}
              <div className="bg-white rounded-2xl border border-slate-200/85 p-3 sm:p-4 shadow-[0_6px_22px_rgba(15,23,42,0.05)] space-y-2.5 animate-pastel-enter">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] border border-slate-200/90 pl-3 pr-1.5 py-1.5 focus-within:border-[#0EA5E9] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0EA5E9]/15 transition-all"
                >
                  <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-slate-400 shrink-0" strokeWidth={2} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={
                      language === 'id'
                        ? 'Cari produk, merek, atau kategori...'
                        : copy.menuSearchInputPlaceholder
                    }
                    aria-label={copy.searchAria}
                    className="flex-1 min-w-0 bg-transparent py-1.5 text-xs sm:text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Reset"
                      className="w-7 h-7 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 sm:px-5 py-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#14B8A6] hover:brightness-[1.04] text-white text-xs sm:text-sm font-display font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_rgba(14,165,233,0.28)]"
                  >
                    {copy.searchBtn}
                  </button>
                </form>

                {/* Quick Search Popular Chips */}
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {QUICK_SEARCH_TAGS.map((tag) => (
                    <button
                      key={tag.key}
                      type="button"
                      onClick={() => {
                        setSearchInput(tag.label);
                        setMenuMode('search');
                        setActiveCategory(null);
                        setSelectedBrand('ALL');
                        setTierFilter('ALL');
                        setActiveSearchQuery(tag.label);
                        setSkuPage(1);
                      }}
                      className="min-h-[32px] px-3 py-1 rounded-full bg-[#F8FAFC] hover:bg-[#F0F9FF] border border-slate-200/90 hover:border-sky-300 text-[#334155] hover:text-[#0369A1] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <QuickTagMiniIcon kind={tag.kind} />
                      <span>{tag.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* SECTION 2: HORIZONTAL BRAND CAROUSEL */}
              <div className="space-y-2.5 animate-pastel-enter">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-tight">
                    Pilih Berdasarkan Brand
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleOpenMenu('brand')}
                    className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#64748B] hover:text-[#9E1B24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Lihat Semua Brand</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                <div className="flex items-start gap-2.5 sm:gap-3 overflow-x-auto pb-1.5 px-0.5 snap-x">
                  {(allStoreBrandCards.length > 0
                    ? allStoreBrandCards.slice(0, 12)
                    : FEATURED_FALLBACK_BRANDS.map((fb) => ({
                        key: fb.key,
                        label: fb.label,
                        count: 0,
                        samplePhotoUrl: undefined,
                        categorySlug: 'perlengkapan-baby',
                      }))
                  ).map((brandItem, idx) => {
                    const isSelectedBrand =
                      selectedBrand !== 'ALL' &&
                      selectedBrand.toLowerCase() === brandItem.label.toLowerCase();
                    const palette = getBrandTilePalette(brandItem.label, idx);
                    const hasRealBrand = allStoreBrandCards.length > 0;
                    const words = brandItem.label.trim().split(/\s+/);
                    const shortPrimary = words.length > 1 ? words[words.length - 1] : brandItem.label;
                    const shortPrefix = words.length > 1 ? words.slice(0, -1).join(' ') : '';

                    return (
                      <button
                        key={brandItem.key}
                        type="button"
                        onClick={() => {
                          if (hasRealBrand) {
                            setSelectedBrand((prev) =>
                              prev.toLowerCase() === brandItem.label.toLowerCase()
                                ? 'ALL'
                                : brandItem.label
                            );
                            setSkuPage(1);
                          } else {
                            setSearchInput(brandItem.label);
                            setMenuMode('search');
                            setActiveCategory(null);
                            setSelectedBrand('ALL');
                            setTierFilter('ALL');
                            setActiveSearchQuery(brandItem.label);
                            setSkuPage(1);
                          }
                        }}
                        className="group w-[78px] sm:w-[88px] shrink-0 snap-start flex flex-col items-center gap-1.5 text-center cursor-pointer"
                      >
                        <div
                          className={`w-[74px] h-[74px] sm:w-[84px] sm:h-[84px] rounded-xl border flex flex-col items-center justify-center p-2 overflow-hidden transition-all shadow-[0_4px_12px_rgba(15,23,42,0.05)] group-hover:-translate-y-0.5 ${
                            isSelectedBrand
                              ? 'ring-2 ring-[#0EA5E9] border-[#0EA5E9] bg-[#F0F9FF]'
                              : palette.bgClass
                          }`}
                        >
                          {brandItem.samplePhotoUrl ? (
                            <ProductVisual
                              categorySlug={brandItem.categorySlug}
                              photoUrl={brandItem.samplePhotoUrl}
                              alt={brandItem.label}
                              fit="contain"
                              className="w-full h-full"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center leading-none text-center px-0.5">
                              {shortPrefix && (
                                <span className="text-[9px] font-bold tracking-wide text-slate-500 uppercase mb-0.5 truncate max-w-[62px]">
                                  {shortPrefix}
                                </span>
                              )}
                              <span
                                className={`font-display text-xs sm:text-sm font-black tracking-tight truncate max-w-[66px] ${palette.accentText}`}
                              >
                                {shortPrimary}
                              </span>
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-semibold leading-tight line-clamp-2 w-full ${
                            isSelectedBrand ? 'text-[#0284C7] font-extrabold' : 'text-[#334155]'
                          }`}
                        >
                          {brandItem.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 3: VISUAL CATEGORY GRID (4-COLUMN SOFT PASTEL) + HORIZONTAL TIER FILTER PILLS */}
              <div className="space-y-3 animate-pastel-enter">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-tight">
                    Kategori Produk
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleOpenMenu('product')}
                    className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#64748B] hover:text-[#9E1B24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Lihat Semua</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                {/* Cheerful 4-Column Category Grid */}
                <div className="grid grid-cols-4 gap-2 sm:gap-3">
                  {visibleCategories.length > 0
                    ? visibleCategories.slice(0, 8).map((cat, idx) => {
                        const label = getCategoryName(cat.slug, cat.name);
                        const themeIdx = resolveVisualCategoryThemeIndex(`${cat.slug} ${label}`, idx);
                        const visualTheme = VISUAL_CATEGORY_THEMES[themeIdx];
                        return (
                          <button
                            key={cat.slug}
                            type="button"
                            onClick={() => {
                              setMenuMode('product');
                              handleSelectCategory(cat.slug);
                            }}
                            className={`group rounded-2xl border p-2.5 sm:p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer hover:-translate-y-0.5 shadow-[0_3px_10px_rgba(15,23,42,0.03)] ${visualTheme.cardClass}`}
                          >
                            <CatalogCategoryArtwork
                              kind={visualTheme.iconKind}
                              className="w-9 h-9 sm:w-11 sm:h-11 transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="font-display text-[10px] sm:text-xs font-bold leading-tight line-clamp-2 break-words w-full">
                              {label}
                            </span>
                          </button>
                        );
                      })
                    : FALLBACK_VISUAL_CATEGORIES.map((cat) => {
                        const visualTheme = VISUAL_CATEGORY_THEMES[cat.themeIdx];
                        return (
                          <button
                            key={cat.slug}
                            type="button"
                            onClick={() => {
                              setSearchInput(cat.searchQuery);
                              setMenuMode('search');
                              setActiveCategory(null);
                              setSelectedBrand('ALL');
                              setTierFilter('ALL');
                              setActiveSearchQuery(cat.searchQuery);
                              setSkuPage(1);
                            }}
                            className={`group rounded-2xl border p-2.5 sm:p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer hover:-translate-y-0.5 shadow-[0_3px_10px_rgba(15,23,42,0.03)] ${visualTheme.cardClass}`}
                          >
                            <CatalogCategoryArtwork
                              kind={visualTheme.iconKind}
                              className="w-9 h-9 sm:w-11 sm:h-11 transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="font-display text-[10px] sm:text-xs font-bold leading-tight line-clamp-2 break-words w-full">
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                </div>

                {/* Horizontal Filter Pills: Semua (active), Gold, Platinum, Premium */}
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pt-0.5">
                  {(
                    [
                      { key: 'ALL', label: copy.tierNames.ALL },
                      { key: 'GOLD', label: copy.tierNames.GOLD },
                      { key: 'PLATINUM', label: copy.tierNames.PLATINUM },
                      { key: 'PREMIUM', label: copy.tierNames.PREMIUM },
                    ] as Array<{ key: 'ALL' | PriceTier; label: string }>
                  ).map((pill) => {
                    const isActive = tierFilter === pill.key;
                    const styleClass =
                      pill.key === 'ALL'
                        ? isActive
                          ? 'bg-[#E6F7F5] border-[#2DD4BF] text-[#0F766E] font-extrabold shadow-2xs'
                          : 'bg-white border-slate-200/90 text-[#475569] hover:border-teal-300'
                        : pill.key === 'GOLD'
                          ? isActive
                            ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E] font-extrabold shadow-2xs'
                            : 'bg-[#FFFDF5] border-[#F5D08A] text-[#92400E] hover:bg-[#FEF3C7]'
                          : isActive
                            ? 'bg-[#EBF5FF] border-[#38BDF8] text-[#0F4C81] font-extrabold shadow-2xs'
                            : 'bg-white border-slate-200/90 text-[#475569] hover:border-sky-300';

                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => {
                          setTierFilter(pill.key);
                          setSkuPage(1);
                        }}
                        className={`min-h-[36px] px-4 py-1.5 rounded-full border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${styleClass}`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}

                  {selectedBrand !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBrand('ALL');
                        setSkuPage(1);
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full border border-rose-200 bg-rose-50 text-[#9E1B24] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-rose-100"
                    >
                      <span>{selectedBrand}</span>
                      <X className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>

              {/* SECTION 4: PRODUCT PREVIEW GRID (2-COLUMN MOBILE / 3-4 COL DESKTOP) */}
              <div className="space-y-3 animate-pastel-enter">
                {renderPaginatedSkuGrid()}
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
                    alt={resolveCatalogCategoryLabel(activeCategory)}
                    fit="contain"
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                    {copy.brandListHeading.replace(
                      '{{cat}}',
                      resolveCatalogCategoryLabel(activeCategory)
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
                      {selectedBrand} · {resolveCatalogCategoryLabel(activeCategory)}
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
                      alt={resolveCatalogCategoryLabel(activeCategory)}
                      fit="contain"
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                      {copy.allProductsInCatHeading.replace(
                        '{{cat}}',
                        resolveCatalogCategoryLabel(activeCategory)
                      )}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] leading-snug break-words">
                      {copy.allProductsInCatDesc.replace(
                        '{{cat}}',
                        resolveCatalogCategoryLabel(activeCategory)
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
                              alt={`${resolveCatalogCategoryLabel(activeCategory)} ${opt.label}`}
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
                    {resolveCatalogCategoryLabel(detailProduct.categorySlug)}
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
                        {detailProduct.priceTier && (
                          <TierBadgeIcon tier={detailProduct.priceTier} className="w-4 h-4" />
                        )}
                        {detailProduct.priceTier || copy.storePriceTag}
                      </dd>
                    </div>
                  </dl>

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
    </main>
  );
};
