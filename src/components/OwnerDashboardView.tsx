import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Crosshair,
  Eye,
  GitBranch,
  Info,
  Loader2,
  Package,
  PackageCheck,
  Plus,
  Power,
  Receipt,
  RefreshCw,
  Save,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  formatRupiah,
  INDONESIA_PROVINCES,
  normalizeServiceFeeConfig,
  resolveCategoryName,
} from '../constants/categories';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse } from '../services/apiClient';
import { dataRepository } from '../services/dataRepository';
import { saveCachedGpsCoords } from '../services/permissionsService';
import {
  subscribeBillingSettlementInFirestore,
  subscribeMultipleStoreOrdersInFirestore,
  subscribeStoreActivityInFirestore,
  subscribeStoreCategoriesInFirestore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
  subscribeStoreReviewsInFirestore,
} from '../services/firestoreSync';
import { getDeviceDashboardReport } from '../storage/deviceStoreDb';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { useI18n } from '../i18n/I18nContext';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';
import { OWNER_EXTRAS_COPY } from '../i18n/dictionaries/ownerExtras';
import { OwnerAccordionCard } from './OwnerAccordionCard';
import type { AppLanguage } from '../i18n/types';
import type {
  BillingGroupSummary,
  BusinessCategoryRecord,
  DashboardReport,
  ProductRecord,
  ReportDateFilter,
  ServiceFeeConfig,
  StaffAccountRole,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';

const OWNER_LOW_STOCK_THRESHOLD = 10;

interface OwnerDashboardViewProps {
  storeId: number;
  store?: StorePublicInfo | null;
  staffToken?: string;
  onSwitchStore?: (branch: StorePublicInfo) => void;
  paymentSettingsSlot?: React.ReactNode;
  passwordSettingsSlot?: React.ReactNode;
}

const OWNER_COPY: Record<
  AppLanguage,
  {
    filterTitles: Record<ReportDateFilter, string>;
    customDateTitle: (date: string) => string;
    loadError: string;
    headerTitle: string;
    headerSubtitle: string;
    tabToday: string;
    tabWeek: string;
    tabMonth: string;
    tabCustom: string;
    sec1Title: string;
    sec1SubtitleSuffix: string;
    searchPlaceholder: string;
    kpiUnitsTitle: string;
    kpiUnitsDesc: string;
    kpiRevenueTitle: string;
    kpiRevenueDesc: string;
    kpiTxTitle: string;
    kpiTxRegular: string;
    kpiTopBrandTitle: string;
    kpiTopBrandUnits: (n: number) => string;
    kpiTopBrandEmpty: string;
    emptySearchTitle: string;
    emptyPeriodTitle: (periodLower: string) => string;
    emptySearchDesc: string;
    emptyPeriodDesc: string;
    colBrand: string;
    colProductsSold: string;
    colTx: string;
    colUnitsSellOut: string;
    colShare: string;
    colTotalRevenue: string;
    colDetails: string;
    closeBtn: string;
    detailSkuBtn: string;
    skuHeading: (brand: string, count: number) => string;
    colProductName: string;
    colCategory: string;
    colUnitsSold: string;
    sec2Title: string;
    kpiSessionsTitle: string;
    kpiSessionsDesc: string;
    kpiSearchesTitle: string;
    kpiSearchesDesc: string;
    kpiViewsTitle: string;
    kpiViewsDesc: string;
    zeroSearchTitle: string;
    zeroSearchEmpty: string;
    searchedCount: (n: number) => string;
    sec3Title: string;
    totalRatingsLabel: string;
    avgRatingLabel: string;
    star3Label: string;
    star2Label: string;
    star1Label: string;
    sec4Title: string;
    importantNoteLabel: string;
    importantNoteBody1: string;
    importantNoteRef: string;
    importantNoteBody2: string;
    colProduct: string;
    colStorePrice: string;
    colStock: string;
    colViews: string;
  }
> = {
  id: {
    filterTitles: {
      today: 'Laporan Harian (Hari Ini)',
      week: 'Laporan Mingguan (Minggu Ini)',
      month: 'Laporan Bulanan (Bulan Ini)',
      custom: 'Laporan Tanggal Pilihan',
    },
    customDateTitle: (date) => `Tanggal ${date}`,
    loadError: 'Gagal memuat laporan dashboard dari perangkat.',
    headerTitle: 'Dashboard Pemilik Toko',
    headerSubtitle:
      'Kelola cabang, akun pegawai, penjualan (sell-out) tiap brand, dan kepuasan konsumen.',
    tabToday: 'Harian',
    tabWeek: 'Mingguan',
    tabMonth: 'Bulanan',
    tabCustom: 'Pilih Tanggal',
    sec1Title: '1. Laporan Penjualan Brand (Sell-Out)',
    sec1SubtitleSuffix: 'Rekap unit terjual dan omzet per brand dari struk belanja konsumen',
    searchPlaceholder: 'Cari nama brand atau produk...',
    kpiUnitsTitle: 'Total Unit Sell-Out',
    kpiUnitsDesc: 'Total barang terjual semua brand',
    kpiRevenueTitle: 'Total Omzet Penjualan',
    kpiRevenueDesc: 'Nilai sell-out produk periode ini',
    kpiTxTitle: 'Total Transaksi Struk',
    kpiTxRegular: 'Struk belanja konsumen',
    kpiTopBrandTitle: 'Brand Terlaris',
    kpiTopBrandUnits: (n) => `${n} unit terjual`,
    kpiTopBrandEmpty: 'Belum ada transaksi',
    emptySearchTitle: 'Brand atau produk tidak ditemukan',
    emptyPeriodTitle: (p) => `Belum ada data sell-out brand pada ${p}`,
    emptySearchDesc: 'Coba kata kunci brand lain atau kosongkan kolom pencarian.',
    emptyPeriodDesc:
      'Data penjualan tiap brand akan tercatat otomatis setiap kali konsumen mencetak struk belanja.',
    colBrand: 'Nama Brand',
    colProductsSold: 'Produk Terjual',
    colTx: 'Transaksi',
    colUnitsSellOut: 'Unit Sell-Out',
    colShare: 'Porsi',
    colTotalRevenue: 'Total Omzet',
    colDetails: 'Rincian',
    closeBtn: 'Tutup',
    detailSkuBtn: 'Detail SKU',
    skuHeading: (brand, count) => `Rincian Produk Sell-Out Brand ${brand} (${count} SKU)`,
    colProductName: 'Nama Produk',
    colCategory: 'Kategori',
    colUnitsSold: 'Unit Terjual',
    sec2Title: '2. Aktivitas Konsumen',
    kpiSessionsTitle: 'Total Penggunaan Aplikasi',
    kpiSessionsDesc: 'Sesi konsumen aktif',
    kpiSearchesTitle: 'Jumlah Pencarian Produk',
    kpiSearchesDesc: 'Kata kunci dicari',
    kpiViewsTitle: 'Jumlah Produk Dilihat',
    kpiViewsDesc: 'Klik detail produk',
    zeroSearchTitle: 'Pencarian yang Tidak Menemukan Produk',
    zeroSearchEmpty: 'Semua pencarian konsumen pada periode ini menemukan produk yang cocok.',
    searchedCount: (n) => `${n}x dicari`,
    sec3Title: '3. Kepuasan Konsumen terhadap Aplikasi',
    totalRatingsLabel: 'Total Penilaian Masuk',
    avgRatingLabel: 'Rata-Rata Penilaian',
    star3Label: 'Sangat Puas (3 Bintang)',
    star2Label: 'Cukup Puas (2 Bintang)',
    star1Label: 'Kurang Puas (1 Bintang)',
    sec4Title: '4. Laporan Aktivitas Produk',
    importantNoteLabel: 'Catatan Penting:',
    importantNoteBody1:
      'Data produk yang paling sering dilihat di bawah ini merupakan data interaksi penggunaan aplikasi. Untuk data penjualan aktual tiap merek, lihat bagian ',
    importantNoteRef: '1. Laporan Penjualan Brand (Sell-Out)',
    importantNoteBody2: ' di atas.',
    colProduct: 'Produk',
    colStorePrice: 'Harga Toko',
    colStock: 'Stok',
    colViews: 'Dilihat',
  },
  zh: {
    filterTitles: {
      today: '每日报表（今日）',
      week: '每周报表（本周）',
      month: '每月报表（本月）',
      custom: '自定义日期报表',
    },
    customDateTitle: (date) => `日期 ${date}`,
    loadError: '从设备加载店主仪表盘报表失败。',
    headerTitle: '店主数据分析仪表盘',
    headerSubtitle: '管理分店、店员账号、各品牌销售报表及顾客满意度。',
    tabToday: '每日',
    tabWeek: '每周',
    tabMonth: '每月',
    tabCustom: '选择日期',
    sec1Title: '1. 品牌销售报表（Sell-Out）',
    sec1SubtitleSuffix: '根据顾客购物小票汇总各品牌已售件数与营业额',
    searchPlaceholder: '搜索品牌或商品名称...',
    kpiUnitsTitle: '总售出件数',
    kpiUnitsDesc: '所有品牌已售商品总数',
    kpiRevenueTitle: '总销售营业额',
    kpiRevenueDesc: '本时段商品销售总额',
    kpiTxTitle: '小票交易总笔数',
    kpiTxRegular: '顾客购物小票',
    kpiTopBrandTitle: '最畅销品牌',
    kpiTopBrandUnits: (n) => `已售 ${n} 件`,
    kpiTopBrandEmpty: '暂无交易',
    emptySearchTitle: '未找到相关品牌或商品',
    emptyPeriodTitle: (p) => `${p}暂无品牌销售数据`,
    emptySearchDesc: '请尝试其他品牌关键词或清空搜索框。',
    emptyPeriodDesc: '每次顾客打印购物小票后，各品牌销售数据将自动记录。',
    colBrand: '品牌名称',
    colProductsSold: '已售商品',
    colTx: '交易笔数',
    colUnitsSellOut: '售出件数',
    colShare: '占比',
    colTotalRevenue: '总营业额',
    colDetails: '明细',
    closeBtn: '收起',
    detailSkuBtn: 'SKU 明细',
    skuHeading: (brand, count) => `${brand} 品牌销售 SKU 明细（共 ${count} 个 SKU）`,
    colProductName: '商品名称',
    colCategory: '分类',
    colUnitsSold: '售出件数',
    sec2Title: '2. 顾客行为数据',
    kpiSessionsTitle: '应用使用总次数',
    kpiSessionsDesc: '活跃顾客会话',
    kpiSearchesTitle: '商品搜索次数',
    kpiSearchesDesc: '搜索关键词次数',
    kpiViewsTitle: '商品浏览次数',
    kpiViewsDesc: '点击查看详情',
    zeroSearchTitle: '未找到商品的搜索词',
    zeroSearchEmpty: '本时段所有顾客搜索均找到了匹配商品。',
    searchedCount: (n) => `被搜索 ${n} 次`,
    sec3Title: '3. 顾客对应用的满意度',
    totalRatingsLabel: '收到评价总数',
    avgRatingLabel: '平均评分',
    star3Label: '非常满意（3星）',
    star2Label: '比较满意（2星）',
    star1Label: '不太满意（1星）',
    sec4Title: '4. 商品互动报表',
    importantNoteLabel: '重要提示：',
    importantNoteBody1: '下方最常被浏览的商品数据仅代表应用内的互动统计。如需查看各品牌的实际销售业绩，请参阅上方第 ',
    importantNoteRef: '1. 品牌销售报表（Sell-Out）',
    importantNoteBody2: ' 部分。',
    colProduct: '商品',
    colStorePrice: '门店价格',
    colStock: '库存',
    colViews: '浏览',
  },
  en: {
    filterTitles: {
      today: 'Daily Report (Today)',
      week: 'Weekly Report (This Week)',
      month: 'Monthly Report (This Month)',
      custom: 'Custom Date Report',
    },
    customDateTitle: (date) => `Date ${date}`,
    loadError: 'Failed to load dashboard report from device.',
    headerTitle: 'Store Owner Dashboard',
    headerSubtitle:
      'Manage branches, staff accounts, product sell-out reports, and customer satisfaction.',
    tabToday: 'Daily',
    tabWeek: 'Weekly',
    tabMonth: 'Monthly',
    tabCustom: 'Pick Date',
    sec1Title: '1. Brand Sales Report (Sell-Out)',
    sec1SubtitleSuffix: 'Units sold and revenue summary per brand from customer receipts',
    searchPlaceholder: 'Search brand or product name...',
    kpiUnitsTitle: 'Total Units Sold',
    kpiUnitsDesc: 'Total items sold across all brands',
    kpiRevenueTitle: 'Total Sales Revenue',
    kpiRevenueDesc: 'Product sell-out value for this period',
    kpiTxTitle: 'Total Receipt Transactions',
    kpiTxRegular: 'Customer shopping receipts',
    kpiTopBrandTitle: 'Top Selling Brand',
    kpiTopBrandUnits: (n) => `${n} units sold`,
    kpiTopBrandEmpty: 'No transactions yet',
    emptySearchTitle: 'No matching brand or product found',
    emptyPeriodTitle: (p) => `No brand sell-out data for ${p}`,
    emptySearchDesc: 'Try another brand keyword or clear the search input.',
    emptyPeriodDesc:
      'Brand sales data is recorded automatically whenever a customer prints a shopping receipt.',
    colBrand: 'Brand Name',
    colProductsSold: 'Products Sold',
    colTx: 'Transactions',
    colUnitsSellOut: 'Units Sold',
    colShare: 'Share',
    colTotalRevenue: 'Total Revenue',
    colDetails: 'Details',
    closeBtn: 'Close',
    detailSkuBtn: 'SKU Details',
    skuHeading: (brand, count) => `Sell-Out SKU Breakdown for ${brand} (${count} SKUs)`,
    colProductName: 'Product Name',
    colCategory: 'Category',
    colUnitsSold: 'Units Sold',
    sec2Title: '2. Consumer Activity',
    kpiSessionsTitle: 'Total App Sessions',
    kpiSessionsDesc: 'Active consumer sessions',
    kpiSearchesTitle: 'Product Searches',
    kpiSearchesDesc: 'Keywords searched',
    kpiViewsTitle: 'Product Views',
    kpiViewsDesc: 'Product detail clicks',
    zeroSearchTitle: 'Searches With No Matching Products',
    zeroSearchEmpty: 'All customer searches in this period found matching products.',
    searchedCount: (n) => `Searched ${n}x`,
    sec3Title: '3. Consumer Satisfaction With App',
    totalRatingsLabel: 'Total Ratings Submitted',
    avgRatingLabel: 'Average Rating',
    star3Label: 'Very Satisfied (3 Stars)',
    star2Label: 'Satisfied (2 Stars)',
    star1Label: 'Needs Improvement (1 Star)',
    sec4Title: '4. Product Activity Report',
    importantNoteLabel: 'Important Note:',
    importantNoteBody1:
      'The most viewed products below reflect in-app consumer interactions. For actual sales figures by brand, see section ',
    importantNoteRef: '1. Brand Sales Report (Sell-Out)',
    importantNoteBody2: ' above.',
    colProduct: 'Product',
    colStorePrice: 'Store Price',
    colStock: 'Stock',
    colViews: 'Views',
  },
  de: {
    filterTitles: {
      today: 'Tagesbericht (Heute)',
      week: 'Wochenbericht (Diese Woche)',
      month: 'Monatsbericht (Dieser Monat)',
      custom: 'Bericht für gewähltes Datum',
    },
    customDateTitle: (date) => `Datum ${date}`,
    loadError: 'Dashboard-Bericht konnte nicht vom Gerät geladen werden.',
    headerTitle: 'Geschäftsinhaber-Dashboard',
    headerSubtitle:
      'Filialen, Mitarbeiterkonten, Marken-Abverkäufe (Sell-Out) und Kundenzufriedenheit verwalten.',
    tabToday: 'Täglich',
    tabWeek: 'Wöchentlich',
    tabMonth: 'Monatlich',
    tabCustom: 'Datum wählen',
    sec1Title: '1. Marken-Verkaufsbericht (Sell-Out)',
    sec1SubtitleSuffix: 'Verkaufte Einheiten und Umsatz pro Marke aus Kundenbelegen',
    searchPlaceholder: 'Marken- oder Produktname suchen...',
    kpiUnitsTitle: 'Gesamte Sell-Out-Einheiten',
    kpiUnitsDesc: 'Verkaufte Artikel aller Marken',
    kpiRevenueTitle: 'Gesamtumsatz',
    kpiRevenueDesc: 'Sell-Out-Warenwert in diesem Zeitraum',
    kpiTxTitle: 'Beleg-Transaktionen gesamt',
    kpiTxRegular: 'Kunden-Einkaufsbelege',
    kpiTopBrandTitle: 'Meistverkaufte Marke',
    kpiTopBrandUnits: (n) => `${n} Einheiten verkauft`,
    kpiTopBrandEmpty: 'Noch keine Transaktionen',
    emptySearchTitle: 'Keine passende Marke oder Produkt gefunden',
    emptyPeriodTitle: (p) => `Noch keine Marken-Sell-Out-Daten für ${p}`,
    emptySearchDesc: 'Versuchen Sie ein anderes Stichwort oder leeren Sie das Suchfeld.',
    emptyPeriodDesc:
      'Markenverkaufsdaten werden automatisch erfasst, sobald ein Kunde einen Beleg druckt.',
    colBrand: 'Markenname',
    colProductsSold: 'Verkaufte Produkte',
    colTx: 'Transaktionen',
    colUnitsSellOut: 'Sell-Out-Einheiten',
    colShare: 'Anteil',
    colTotalRevenue: 'Gesamtumsatz',
    colDetails: 'Details',
    closeBtn: 'Schließen',
    detailSkuBtn: 'SKU-Details',
    skuHeading: (brand, count) => `Sell-Out-SKU-Details für ${brand} (${count} SKUs)`,
    colProductName: 'Produktname',
    colCategory: 'Kategorie',
    colUnitsSold: 'Verkaufte Einheiten',
    sec2Title: '2. Kundenaktivität',
    kpiSessionsTitle: 'App-Nutzungen gesamt',
    kpiSessionsDesc: 'Aktive Kundensitzungen',
    kpiSearchesTitle: 'Produktsuchen',
    kpiSearchesDesc: 'Gesuchte Stichwörter',
    kpiViewsTitle: 'Produktansichten',
    kpiViewsDesc: 'Klicks auf Produktdetails',
    zeroSearchTitle: 'Suchen ohne Treffer',
    zeroSearchEmpty: 'Alle Kundensuchen in diesem Zeitraum haben passende Produkte gefunden.',
    searchedCount: (n) => `${n}x gesucht`,
    sec3Title: '3. Kundenzufriedenheit mit der App',
    totalRatingsLabel: 'Eingegangene Bewertungen',
    avgRatingLabel: 'Durchschnittsbewertung',
    star3Label: 'Sehr zufrieden (3 Sterne)',
    star2Label: 'Zufrieden (2 Sterne)',
    star1Label: 'Unzufrieden (1 Stern)',
    sec4Title: '4. Produktaktivitätsbericht',
    importantNoteLabel: 'Wichtiger Hinweis:',
    importantNoteBody1:
      'Die meistangesehenen Produkte unten zeigen nur App-Interaktionen. Für tatsächliche Verkäufe je Marke siehe Abschnitt ',
    importantNoteRef: '1. Marken-Verkaufsbericht (Sell-Out)',
    importantNoteBody2: ' oben.',
    colProduct: 'Produkt',
    colStorePrice: 'Ladenpreis',
    colStock: 'Bestand',
    colViews: 'Aufrufe',
  },
  vi: {
    filterTitles: {
      today: 'Báo cáo hằng ngày (Hôm nay)',
      week: 'Báo cáo hằng tuần (Tuần này)',
      month: 'Báo cáo hằng tháng (Tháng này)',
      custom: 'Báo cáo theo ngày chọn',
    },
    customDateTitle: (date) => `Ngày ${date}`,
    loadError: 'Không thể tải báo cáo bảng điều khiển từ thiết bị.',
    headerTitle: 'Bảng điều khiển Chủ cửa hàng',
    headerSubtitle:
      'Quản lý chi nhánh, tài khoản nhân viên, doanh số từng thương hiệu và mức độ hài lòng.',
    tabToday: 'Hằng ngày',
    tabWeek: 'Hằng tuần',
    tabMonth: 'Hằng tháng',
    tabCustom: 'Chọn ngày',
    sec1Title: '1. Báo cáo bán hàng theo thương hiệu (Sell-Out)',
    sec1SubtitleSuffix: 'Tổng hợp số lượng bán và doanh thu theo thương hiệu từ hóa đơn khách',
    searchPlaceholder: 'Tìm tên thương hiệu hoặc sản phẩm...',
    kpiUnitsTitle: 'Tổng đơn vị Sell-Out',
    kpiUnitsDesc: 'Tổng hàng đã bán của mọi thương hiệu',
    kpiRevenueTitle: 'Tổng doanh thu bán hàng',
    kpiRevenueDesc: 'Giá trị hàng bán ra trong kỳ',
    kpiTxTitle: 'Tổng giao dịch hóa đơn',
    kpiTxRegular: 'Hóa đơn mua hàng của khách',
    kpiTopBrandTitle: 'Thương hiệu bán chạy nhất',
    kpiTopBrandUnits: (n) => `Đã bán ${n} sản phẩm`,
    kpiTopBrandEmpty: 'Chưa có giao dịch',
    emptySearchTitle: 'Không tìm thấy thương hiệu hoặc sản phẩm',
    emptyPeriodTitle: (p) => `Chưa có dữ liệu sell-out thương hiệu cho ${p}`,
    emptySearchDesc: 'Thử từ khóa khác hoặc xóa ô tìm kiếm.',
    emptyPeriodDesc:
      'Dữ liệu bán hàng theo thương hiệu sẽ tự động ghi nhận mỗi khi in hóa đơn.',
    colBrand: 'Tên thương hiệu',
    colProductsSold: 'Sản phẩm đã bán',
    colTx: 'Giao dịch',
    colUnitsSellOut: 'Số lượng Sell-Out',
    colShare: 'Tỷ trọng',
    colTotalRevenue: 'Tổng doanh thu',
    colDetails: 'Chi tiết',
    closeBtn: 'Đóng',
    detailSkuBtn: 'Chi tiết SKU',
    skuHeading: (brand, count) => `Chi tiết SKU Sell-Out của ${brand} (${count} SKU)`,
    colProductName: 'Tên sản phẩm',
    colCategory: 'Danh mục',
    colUnitsSold: 'Số lượng bán',
    sec2Title: '2. Hoạt động của khách hàng',
    kpiSessionsTitle: 'Tổng lượt dùng ứng dụng',
    kpiSessionsDesc: 'Phiên khách hàng hoạt động',
    kpiSearchesTitle: 'Lượt tìm kiếm sản phẩm',
    kpiSearchesDesc: 'Từ khóa đã tìm',
    kpiViewsTitle: 'Lượt xem sản phẩm',
    kpiViewsDesc: 'Nhấn xem chi tiết sản phẩm',
    zeroSearchTitle: 'Tìm kiếm không có kết quả',
    zeroSearchEmpty: 'Mọi lượt tìm kiếm của khách trong kỳ này đều có sản phẩm phù hợp.',
    searchedCount: (n) => `Tìm ${n} lần`,
    sec3Title: '3. Mức độ hài lòng với ứng dụng',
    totalRatingsLabel: 'Tổng đánh giá đã nhận',
    avgRatingLabel: 'Đánh giá trung bình',
    star3Label: 'Rất hài lòng (3 Sao)',
    star2Label: 'Khá hài lòng (2 Sao)',
    star1Label: 'Chưa hài lòng (1 Sao)',
    sec4Title: '4. Báo cáo tương tác sản phẩm',
    importantNoteLabel: 'Lưu ý quan trọng:',
    importantNoteBody1:
      'Danh sách sản phẩm được xem nhiều nhất bên dưới chỉ phản ánh tương tác trong ứng dụng. Để xem doanh số thực tế theo thương hiệu, hãy xem mục ',
    importantNoteRef: '1. Báo cáo bán hàng theo thương hiệu (Sell-Out)',
    importantNoteBody2: ' ở trên.',
    colProduct: 'Sản phẩm',
    colStorePrice: 'Giá cửa hàng',
    colStock: 'Tồn kho',
    colViews: 'Lượt xem',
  },
  tl: {
    filterTitles: {
      today: 'Pang-araw-araw na Ulat (Ngayon)',
      week: 'Lingguhang Ulat (Ngayong Linggo)',
      month: 'Buwanang Ulat (Ngayong Buwan)',
      custom: 'Ulat sa Napiling Petsa',
    },
    customDateTitle: (date) => `Petsa ${date}`,
    loadError: 'Nabigong i-load ang dashboard report mula sa device.',
    headerTitle: 'Dashboard ng May-ari ng Tindahan',
    headerSubtitle:
      'Pamahalaan ang mga branch, staff account, benta ng bawat brand, at kasiyahan ng mamimili.',
    tabToday: 'Araw-araw',
    tabWeek: 'Lingguhan',
    tabMonth: 'Buwanan',
    tabCustom: 'Piliin Petsa',
    sec1Title: '1. Ulat ng Benta ng Brand (Sell-Out)',
    sec1SubtitleSuffix: 'Buod ng nabentang piraso at kita bawat brand mula sa mga resibo',
    searchPlaceholder: 'Maghanap ng brand o produkto...',
    kpiUnitsTitle: 'Kabuuang Nabentang Unit',
    kpiUnitsDesc: 'Lahat ng naibentang item sa bawat brand',
    kpiRevenueTitle: 'Kabuuang Kita sa Benta',
    kpiRevenueDesc: 'Halaga ng sell-out sa panahong ito',
    kpiTxTitle: 'Kabuuang Transaksyon ng Resibo',
    kpiTxRegular: 'Mga resibo ng mamimili',
    kpiTopBrandTitle: 'Pinakamabentang Brand',
    kpiTopBrandUnits: (n) => `${n} unit ang nabenta`,
    kpiTopBrandEmpty: 'Wala pang transaksyon',
    emptySearchTitle: 'Walang nahanap na brand o produkto',
    emptyPeriodTitle: (p) => `Wala pang datos ng sell-out para sa ${p}`,
    emptySearchDesc: 'Subukan ang ibang keyword o burahin ang paghahanap.',
    emptyPeriodDesc:
      'Awtomatikong naitatala ang benta ng bawat brand tuwing may nai-print na resibo.',
    colBrand: 'Pangalan ng Brand',
    colProductsSold: 'Nabentang Produkto',
    colTx: 'Transaksyon',
    colUnitsSellOut: 'Unit Sell-Out',
    colShare: 'Bahagi',
    colTotalRevenue: 'Kabuuang Kita',
    colDetails: 'Detalye',
    closeBtn: 'Isara',
    detailSkuBtn: 'Detalye ng SKU',
    skuHeading: (brand, count) => `Detalye ng Sell-Out SKU para sa ${brand} (${count} SKU)`,
    colProductName: 'Pangalan ng Produkto',
    colCategory: 'Kategorya',
    colUnitsSold: 'Nabentang Unit',
    sec2Title: '2. Aktibidad ng Mamimili',
    kpiSessionsTitle: 'Kabuuang Paggamit ng App',
    kpiSessionsDesc: 'Aktibong session ng mamimili',
    kpiSearchesTitle: 'Bilang ng Paghahanap',
    kpiSearchesDesc: 'Mga hinanap na keyword',
    kpiViewsTitle: 'Bilang ng Tiningnang Produkto',
    kpiViewsDesc: 'Mga pag-click sa detalye ng produkto',
    zeroSearchTitle: 'Mga Paghahanap na Walang Resulta',
    zeroSearchEmpty: 'Lahat ng paghahanap ng mamimili ay nakahanap ng tugmang produkto.',
    searchedCount: (n) => `${n}x hinanap`,
    sec3Title: '3. Kasiyahan ng Mamimili sa App',
    totalRatingsLabel: 'Kabuuang Natanggap na Rating',
    avgRatingLabel: 'Karaniwang Rating',
    star3Label: 'Lubhang Kuntento (3 Bituin)',
    star2Label: 'Katamtaman (2 Bituin)',
    star1Label: 'Kulang pa (1 Bituin)',
    sec4Title: '4. Ulat sa Aktibidad ng Produkto',
    importantNoteLabel: 'Mahalagang Paalala:',
    importantNoteBody1:
      'Ang pinakamadalas tingnang produkto sa ibaba ay interaksyon sa app lamang. Para sa aktwal na benta ng bawat brand, tingnan ang seksyon ',
    importantNoteRef: '1. Ulat ng Benta ng Brand (Sell-Out)',
    importantNoteBody2: ' sa itaas.',
    colProduct: 'Produkto',
    colStorePrice: 'Presyo sa Tindahan',
    colStock: 'Stock',
    colViews: 'Tiningnan',
  },
  ko: {
    filterTitles: {
      today: '일일 보고서 (오늘)',
      week: '주간 보고서 (이번 주)',
      month: '월간 보고서 (이번 달)',
      custom: '지정 날짜 보고서',
    },
    customDateTitle: (date) => `날짜 ${date}`,
    loadError: '기기에서 대시보드 보고서를 불러오지 못했습니다.',
    headerTitle: '매장 점주 대시보드',
    headerSubtitle:
      '지점, 직원 계정, 브랜드별 판매(Sell-Out) 및 고객 만족도를 관리하세요.',
    tabToday: '일간',
    tabWeek: '주간',
    tabMonth: '월간',
    tabCustom: '날짜 선택',
    sec1Title: '1. 브랜드별 판매 보고서 (Sell-Out)',
    sec1SubtitleSuffix: '고객 영수증 기준 브랜드별 판매 수량 및 매출 요약',
    searchPlaceholder: '브랜드 또는 상품명 검색...',
    kpiUnitsTitle: '총 판매 수량',
    kpiUnitsDesc: '전체 브랜드 판매 합계',
    kpiRevenueTitle: '총 판매 매출',
    kpiRevenueDesc: '해당 기간 상품 매출액',
    kpiTxTitle: '총 영수증 거래 수',
    kpiTxRegular: '고객 구매 영수증',
    kpiTopBrandTitle: '최고 매출 브랜드',
    kpiTopBrandUnits: (n) => `${n}개 판매됨`,
    kpiTopBrandEmpty: '아직 거래 내역이 없습니다',
    emptySearchTitle: '일치하는 브랜드나 상품이 없습니다',
    emptyPeriodTitle: (p) => `${p} 브랜드 판매 데이터가 아직 없습니다`,
    emptySearchDesc: '다른 키워드로 검색하거나 검색어를 지워 보세요.',
    emptyPeriodDesc:
      '고객 영수증이 출력될 때마다 브랜드별 판매 데이터가 자동으로 기록됩니다.',
    colBrand: '브랜드명',
    colProductsSold: '판매 상품 수',
    colTx: '거래 건수',
    colUnitsSellOut: '판매 수량',
    colShare: '비중',
    colTotalRevenue: '총 매출',
    colDetails: '상세',
    closeBtn: '닫기',
    detailSkuBtn: 'SKU 상세',
    skuHeading: (brand, count) => `${brand} 브랜드 판매 SKU 상세 (${count}개 SKU)`,
    colProductName: '상품명',
    colCategory: '카테고리',
    colUnitsSold: '판매 수량',
    sec2Title: '2. 고객 활동 현황',
    kpiSessionsTitle: '총 앱 이용 수',
    kpiSessionsDesc: '활성 고객 세션',
    kpiSearchesTitle: '상품 검색 횟수',
    kpiSearchesDesc: '검색된 키워드',
    kpiViewsTitle: '상품 조회 횟수',
    kpiViewsDesc: '상품 상세 클릭 수',
    zeroSearchTitle: '검색 결과 없음 키워드',
    zeroSearchEmpty: '해당 기간의 모든 고객 검색에서 일치하는 상품이 발견되었습니다.',
    searchedCount: (n) => `${n}회 검색됨`,
    sec3Title: '3. 앱 이용 고객 만족도',
    totalRatingsLabel: '총 접수 평가 수',
    avgRatingLabel: '평균 평점',
    star3Label: '매우 만족 (별 3개)',
    star2Label: '만족 (별 2개)',
    star1Label: '아쉬움 (별 1개)',
    sec4Title: '4. 상품 활동 보고서',
    importantNoteLabel: '중요 안내:',
    importantNoteBody1:
      '아래 최다 조회 상품 데이터는 앱 내 상호작용 지표입니다. 브랜드별 실제 판매 실적은 위 ',
    importantNoteRef: '1. 브랜드별 판매 보고서 (Sell-Out)',
    importantNoteBody2: ' 섹션을 확인하세요.',
    colProduct: '상품',
    colStorePrice: '매장가',
    colStock: '재고',
    colViews: '조회수',
  },
  ja: {
    filterTitles: {
      today: '日次レポート（本日）',
      week: '週次レポート（今週）',
      month: '月次レポート（今月）',
      custom: '指定日レポート',
    },
    customDateTitle: (date) => `日付 ${date}`,
    loadError: '端末からダッシュボードレポートを読み込めませんでした。',
    headerTitle: '店舗オーナーダッシュボード',
    headerSubtitle:
      '支店、スタッフアカウント、ブランド別売上（Sell-Out）、顧客満足度を管理します。',
    tabToday: '日次',
    tabWeek: '週次',
    tabMonth: '月次',
    tabCustom: '日付選択',
    sec1Title: '1. ブランド別売上レポート（Sell-Out）',
    sec1SubtitleSuffix: 'お客様レシートに基づくブランド別の販売数・売上集計',
    searchPlaceholder: 'ブランド名または商品名を検索...',
    kpiUnitsTitle: '総販売点数',
    kpiUnitsDesc: '全ブランドの販売合計点数',
    kpiRevenueTitle: '総売上金額',
    kpiRevenueDesc: '対象期間の販売額',
    kpiTxTitle: '総レシート件数',
    kpiTxRegular: 'お客様の購入レシート',
    kpiTopBrandTitle: '売れ筋トップブランド',
    kpiTopBrandUnits: (n) => `${n}点販売`,
    kpiTopBrandEmpty: 'まだ取引がありません',
    emptySearchTitle: '一致するブランド・商品が見つかりません',
    emptyPeriodTitle: (p) => `${p}のブランド売上データはまだありません`,
    emptySearchDesc: '別のキーワードを試すか検索欄をクリアしてください。',
    emptyPeriodDesc:
      'お客様がレシートを印刷するたびにブランド別売上データが自動記録されます。',
    colBrand: 'ブランド名',
    colProductsSold: '販売商品数',
    colTx: '取引件数',
    colUnitsSellOut: '販売点数',
    colShare: '割合',
    colTotalRevenue: '総売上',
    colDetails: '詳細',
    closeBtn: '閉じる',
    detailSkuBtn: 'SKU詳細',
    skuHeading: (brand, count) => `${brand} ブランド売上SKU内訳（${count} SKU）`,
    colProductName: '商品名',
    colCategory: 'カテゴリー',
    colUnitsSold: '販売数',
    sec2Title: '2. お客様のアクティビティ',
    kpiSessionsTitle: 'アプリ総利用回数',
    kpiSessionsDesc: '有効な顧客セッション',
    kpiSearchesTitle: '商品検索回数',
    kpiSearchesDesc: '検索されたキーワード',
    kpiViewsTitle: '商品閲覧回数',
    kpiViewsDesc: '商品詳細のクリック数',
    zeroSearchTitle: 'ヒットしなかった検索語',
    zeroSearchEmpty: 'この期間の検索はすべて該当商品が見つかりました。',
    searchedCount: (n) => `${n}回検索`,
    sec3Title: '3. アプリに対する顧客満足度',
    totalRatingsLabel: '総評価数',
    avgRatingLabel: '平均評価',
    star3Label: '非常に満足（3つ星）',
    star2Label: 'まあまあ満足（2つ星）',
    star1Label: '不満（1つ星）',
    sec4Title: '4. 商品アクティビティレポート',
    importantNoteLabel: '重要なお知らせ:',
    importantNoteBody1:
      '以下の閲覧数データはお使いのアプリ内操作統計のみを示しています。ブランド別の実売実績については、上の ',
    importantNoteRef: '1. ブランド別売上レポート（Sell-Out）',
    importantNoteBody2: ' をご覧ください。',
    colProduct: '商品',
    colStorePrice: '店舗価格',
    colStock: '在庫',
    colViews: '閲覧数',
  },
  ar: {
    filterTitles: {
      today: 'التقرير اليومي (اليوم)',
      week: 'التقرير الأسبوعي (هذا الأسبوع)',
      month: 'التقرير الشهري (هذا الشهر)',
      custom: 'تقرير بتاريخ مخصص',
    },
    customDateTitle: (date) => `تاريخ ${date}`,
    loadError: 'فشل تحميل تقرير لوحة التحكم من الجهاز.',
    headerTitle: 'لوحة تحكم مالك المتجر',
    headerSubtitle:
      'إدارة الفروع وحسابات الموظفين ومبيعات كل علامة تجارية ورضا العملاء.',
    tabToday: 'يومي',
    tabWeek: 'أسبوعي',
    tabMonth: 'شهري',
    tabCustom: 'اختر تاريخًا',
    sec1Title: '1. تقرير مبيعات العلامات التجارية (Sell-Out)',
    sec1SubtitleSuffix: 'ملخص الوحدات المباعة والإيرادات لكل علامة تجارية من إيصالات العملاء',
    searchPlaceholder: 'ابحث عن اسم العلامة أو المنتج...',
    kpiUnitsTitle: 'إجمالي الوحدات المباعة',
    kpiUnitsDesc: 'إجمالي القطع المباعة لجميع العلامات',
    kpiRevenueTitle: 'إجمالي إيرادات المبيعات',
    kpiRevenueDesc: 'قيمة المبيعات خلال هذه الفترة',
    kpiTxTitle: 'إجمالي معاملات الإيصالات',
    kpiTxRegular: 'إيصالات مشتريات العملاء',
    kpiTopBrandTitle: 'العلامة الأكثر مبيعًا',
    kpiTopBrandUnits: (n) => `${n} وحدة مباعة`,
    kpiTopBrandEmpty: 'لا توجد معاملات بعد',
    emptySearchTitle: 'لم يتم العثور على علامة تجارية أو منتج مطابق',
    emptyPeriodTitle: (p) => `لا توجد بيانات مبيعات للعلامات في ${p}`,
    emptySearchDesc: 'جرّب كلمة بحث أخرى أو امسح حقل البحث.',
    emptyPeriodDesc:
      'تُسجَّل بيانات مبيعات كل علامة تجارية تلقائيًا عند طباعة إيصال العميل.',
    colBrand: 'اسم العلامة',
    colProductsSold: 'المنتجات المباعة',
    colTx: 'المعاملات',
    colUnitsSellOut: 'الوحدات المباعة',
    colShare: 'الحصة',
    colTotalRevenue: 'إجمالي الإيرادات',
    colDetails: 'التفاصيل',
    closeBtn: 'إغلاق',
    detailSkuBtn: 'تفاصيل SKU',
    skuHeading: (brand, count) => `تفاصيل مبيعات SKU للعلامة ${brand} (${count} SKU)`,
    colProductName: 'اسم المنتج',
    colCategory: 'الفئة',
    colUnitsSold: 'الوحدات المباعة',
    sec2Title: '2. نشاط العملاء',
    kpiSessionsTitle: 'إجمالي استخدامات التطبيق',
    kpiSessionsDesc: 'جلسات العملاء النشطة',
    kpiSearchesTitle: 'عمليات البحث عن المنتجات',
    kpiSearchesDesc: 'الكلمات التي تم البحث عنها',
    kpiViewsTitle: 'مرات عرض المنتجات',
    kpiViewsDesc: 'نقرات تفاصيل المنتج',
    zeroSearchTitle: 'عمليات بحث بدون نتائج',
    zeroSearchEmpty: 'كل عمليات بحث العملاء في هذه الفترة عثرت على منتجات مطابقة.',
    searchedCount: (n) => `بُحث ${n} مرة`,
    sec3Title: '3. رضا العملاء عن التطبيق',
    totalRatingsLabel: 'إجمالي التقييمات المستلمة',
    avgRatingLabel: 'متوسط التقييم',
    star3Label: 'راضٍ جدًا (3 نجوم)',
    star2Label: 'راضٍ (نجمتان)',
    star1Label: 'غير راضٍ (نجمة واحدة)',
    sec4Title: '4. تقرير نشاط المنتجات',
    importantNoteLabel: 'ملاحظة مهمة:',
    importantNoteBody1:
      'تعكس المنتجات الأكثر مشاهدة أدناه تفاعلات التطبيق فقط. للاطلاع على المبيعات الفعلية لكل علامة، راجع القسم ',
    importantNoteRef: '1. تقرير مبيعات العلامات التجارية (Sell-Out)',
    importantNoteBody2: ' أعلاه.',
    colProduct: 'المنتج',
    colStorePrice: 'سعر المتجر',
    colStock: 'المخزون',
    colViews: 'المشاهدات',
  },
  pt: {
    filterTitles: {
      today: 'Relatório Diário (Hoje)',
      week: 'Relatório Semanal (Esta Semana)',
      month: 'Relatório Mensal (Este Mês)',
      custom: 'Relatório por Data',
    },
    customDateTitle: (date) => `Data ${date}`,
    loadError: 'Falha ao carregar o relatório do painel a partir do dispositivo.',
    headerTitle: 'Painel do Proprietário da Loja',
    headerSubtitle:
      'Gerencie filiais, contas de funcionários, vendas por marca e satisfação dos clientes.',
    tabToday: 'Diário',
    tabWeek: 'Semanal',
    tabMonth: 'Mensal',
    tabCustom: 'Escolher Data',
    sec1Title: '1. Relatório de Vendas por Marca (Sell-Out)',
    sec1SubtitleSuffix: 'Resumo de unidades vendidas e faturação por marca a partir dos recibos',
    searchPlaceholder: 'Pesquisar marca ou produto...',
    kpiUnitsTitle: 'Total de Unidades Vendidas',
    kpiUnitsDesc: 'Total de artigos vendidos em todas as marcas',
    kpiRevenueTitle: 'Faturação Total de Vendas',
    kpiRevenueDesc: 'Valor de vendas do período',
    kpiTxTitle: 'Total de Transações',
    kpiTxRegular: 'Recibos de compras dos clientes',
    kpiTopBrandTitle: 'Marca Mais Vendida',
    kpiTopBrandUnits: (n) => `${n} unidades vendidas`,
    kpiTopBrandEmpty: 'Ainda sem transações',
    emptySearchTitle: 'Marca ou produto não encontrado',
    emptyPeriodTitle: (p) => `Ainda não há vendas por marca em ${p}`,
    emptySearchDesc: 'Tente outra palavra-chave de marca ou limpe a pesquisa.',
    emptyPeriodDesc:
      'Os dados de vendas por marca são registados automaticamente sempre que um cliente imprime um recibo.',
    colBrand: 'Marca',
    colProductsSold: 'Produtos Vendidos',
    colTx: 'Transações',
    colUnitsSellOut: 'Unid. Vendidas',
    colShare: 'Quota',
    colTotalRevenue: 'Faturação Total',
    colDetails: 'Detalhes',
    closeBtn: 'Fechar',
    detailSkuBtn: 'Detalhes SKU',
    skuHeading: (brand, count) => `Detalhes de Vendas SKU da Marca ${brand} (${count} SKUs)`,
    colProductName: 'Nome do Produto',
    colCategory: 'Categoria',
    colUnitsSold: 'Unidades Vendidas',
    sec2Title: '2. Atividade dos Consumidores',
    kpiSessionsTitle: 'Total de Utilizações da App',
    kpiSessionsDesc: 'Sessões ativas de clientes',
    kpiSearchesTitle: 'Pesquisas de Produtos',
    kpiSearchesDesc: 'Termos pesquisados',
    kpiViewsTitle: 'Visualizações de Produtos',
    kpiViewsDesc: 'Cliques nos detalhes',
    zeroSearchTitle: 'Pesquisas Sem Resultados',
    zeroSearchEmpty: 'Todas as pesquisas dos clientes encontraram produtos correspondentes.',
    searchedCount: (n) => `Pesquisado ${n}x`,
    sec3Title: '3. Satisfação dos Clientes com a App',
    totalRatingsLabel: 'Total de Avaliações Recebidas',
    avgRatingLabel: 'Avaliação Média',
    star3Label: 'Muito Satisfeito (3 Estrelas)',
    star2Label: 'Satisfeito (2 Estrelas)',
    star1Label: 'Pouco Satisfeito (1 Estrela)',
    sec4Title: '4. Relatório de Atividade dos Produtos',
    importantNoteLabel: 'Nota Importante:',
    importantNoteBody1:
      'Os dados dos produtos mais vistos abaixo refletem apenas interações na aplicação. Para dados reais de vendas por marca, consulte a secção ',
    importantNoteRef: '1. Relatório de Vendas por Marca (Sell-Out)',
    importantNoteBody2: ' acima.',
    colProduct: 'Produto',
    colStorePrice: 'Preço da Loja',
    colStock: 'Stock',
    colViews: 'Vistos',
  },
  ms: {
    filterTitles: {
      today: 'Laporan Harian (Hari Ini)',
      week: 'Laporan Mingguan (Minggu Ini)',
      month: 'Laporan Bulanan (Bulan Ini)',
      custom: 'Laporan Tarikh Pilihan',
    },
    customDateTitle: (date) => `Tarikh ${date}`,
    loadError: 'Gagal memuatkan laporan papan pemuka daripada peranti.',
    headerTitle: 'Papan Pemuka Pemilik Kedai',
    headerSubtitle:
      'Urus cawangan, akaun pekerja, laporan jualan setiap jenama dan kepuasan pelanggan.',
    tabToday: 'Harian',
    tabWeek: 'Mingguan',
    tabMonth: 'Bulanan',
    tabCustom: 'Pilih Tarikh',
    sec1Title: '1. Laporan Jualan Jenama (Sell-Out)',
    sec1SubtitleSuffix: 'Rumusan unit terjual dan hasil jualan setiap jenama daripada resit pelanggan',
    searchPlaceholder: 'Cari nama jenama atau produk...',
    kpiUnitsTitle: 'Jumlah Unit Sell-Out',
    kpiUnitsDesc: 'Jumlah barang terjual semua jenama',
    kpiRevenueTitle: 'Jumlah Hasil Jualan',
    kpiRevenueDesc: 'Nilai sell-out produk tempoh ini',
    kpiTxTitle: 'Jumlah Transaksi Resit',
    kpiTxRegular: 'Resit belian pelanggan',
    kpiTopBrandTitle: 'Jenama Terlaris',
    kpiTopBrandUnits: (n) => `${n} unit terjual`,
    kpiTopBrandEmpty: 'Belum ada transaksi',
    emptySearchTitle: 'Jenama atau produk tidak ditemui',
    emptyPeriodTitle: (p) => `Belum ada data sell-out jenama pada ${p}`,
    emptySearchDesc: 'Cuba kata kunci jenama lain atau kosongkan ruangan carian.',
    emptyPeriodDesc:
      'Data jualan setiap jenama akan direkodkan secara automatik setiap kali pelanggan mencetak resit belian.',
    colBrand: 'Nama Jenama',
    colProductsSold: 'Produk Terjual',
    colTx: 'Transaksi',
    colUnitsSellOut: 'Unit Sell-Out',
    colShare: 'Bahagian',
    colTotalRevenue: 'Jumlah Hasil',
    colDetails: 'Butiran',
    closeBtn: 'Tutup',
    detailSkuBtn: 'Butiran SKU',
    skuHeading: (brand, count) => `Butiran Produk Sell-Out Jenama ${brand} (${count} SKU)`,
    colProductName: 'Nama Produk',
    colCategory: 'Kategori',
    colUnitsSold: 'Unit Terjual',
    sec2Title: '2. Aktiviti Pelanggan',
    kpiSessionsTitle: 'Jumlah Penggunaan Aplikasi',
    kpiSessionsDesc: 'Sesi pelanggan aktif',
    kpiSearchesTitle: 'Bilangan Carian Produk',
    kpiSearchesDesc: 'Kata kunci dicari',
    kpiViewsTitle: 'Bilangan Produk Dilihat',
    kpiViewsDesc: 'Klik butiran maklumat',
    zeroSearchTitle: 'Carian yang Tidak Menemui Produk',
    zeroSearchEmpty: 'Semua carian pelanggan pada tempoh ini menemui produk yang sesuai.',
    searchedCount: (n) => `${n}x dicari`,
    sec3Title: '3. Kepuasan Pelanggan terhadap Aplikasi',
    totalRatingsLabel: 'Jumlah Penilaian Masuk',
    avgRatingLabel: 'Purata Penilaian',
    star3Label: 'Sangat Puas (3 Bintang)',
    star2Label: 'Cukup Puas (2 Bintang)',
    star1Label: 'Kurang Puas (1 Bintang)',
    sec4Title: '4. Laporan Aktiviti Produk',
    importantNoteLabel: 'Catatan Penting:',
    importantNoteBody1:
      'Data produk yang paling kerap dilihat di bawah merupakan data interaksi penggunaan aplikasi. Untuk data jualan sebenar setiap jenama, lihat bahagian ',
    importantNoteRef: '1. Laporan Jualan Jenama (Sell-Out)',
    importantNoteBody2: ' di atas.',
    colProduct: 'Produk',
    colStorePrice: 'Harga Kedai',
    colStock: 'Stok',
    colViews: 'Dilihat',
  },
};

export const OwnerDashboardView: React.FC<OwnerDashboardViewProps> = ({
  storeId,
  store,
  staffToken,
  onSwitchStore,
  paymentSettingsSlot,
  passwordSettingsSlot,
}) => {
  const { language, locale, tr, getCategoryName } = useI18n();
  const copy = OWNER_COPY[language] || OWNER_COPY.id;
  const ex = OWNER_EXTRAS_COPY[language] || OWNER_EXTRAS_COPY.id;
  const [openSections, setOpenSections] = useState({
    lowStock: false,
    billing: false,
    branches: false,
    staff: false,
    brandSales: false,
    consumerActivity: false,
    satisfaction: false,
    productActivity: false,
  });
  const toggleSection = (key: keyof typeof openSections) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // Real-time Low Stock (<= 10 pcs) across all owned stores
  const [ownerStoreProductsMap, setOwnerStoreProductsMap] = useState<
    Record<number, ProductRecord[]>
  >({});
  const [loadingOwnerLowStock, setLoadingOwnerLowStock] = useState(false);
  const [ownerLowStockStoreFilter, setOwnerLowStockStoreFilter] = useState<'ALL' | number>('ALL');
  const [ownerLowStockStatusFilter, setOwnerLowStockStatusFilter] = useState<
    'all' | 'zero' | 'low'
  >('all');
  const [ownerLowStockSearch, setOwnerLowStockSearch] = useState('');
  const [ownerLowStockDrafts, setOwnerLowStockDrafts] = useState<Record<string, string>>({});
  const [ownerLowStockSavingKey, setOwnerLowStockSavingKey] = useState<string | null>(null);
  const [ownerLowStockNotice, setOwnerLowStockNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [filter, setFilter] = useState<ReportDateFilter>('today');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [brandQuery, setBrandQuery] = useState('');
  const [expandedBrandKey, setExpandedBrandKey] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [storeCategories, setStoreCategories] = useState<StoreCategoryRecord[]>([]);

  // Branch management state
  const [branches, setBranches] = useState<StorePublicInfo[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [categories, setCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );
  const [branchLabel, setBranchLabel] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchProvince, setBranchProvince] = useState(store?.province || 'DKI Jakarta');
  const [branchCity, setBranchCity] = useState(store?.city || '');
  const [branchCategory, setBranchCategory] = useState(
    store?.businessCategory || DEFAULT_BUSINESS_CATEGORIES[0]?.name || 'Minimarket'
  );
  const [branchLat, setBranchLat] = useState('');
  const [branchLng, setBranchLng] = useState('');
  const [locatingBranchGps, setLocatingBranchGps] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [branchMsg, setBranchMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Staff & Sprinter accounts management state (unlimited per store)
  const [staffAccounts, setStaffAccounts] = useState<StoreStaffAccount[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffUserId, setStaffUserId] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<StaffAccountRole>('sprinter');
  const [staffFilter, setStaffFilter] = useState<'all' | StaffAccountRole>('all');
  const [staffTargetStoreId, setStaffTargetStoreId] = useState<number>(storeId);
  const [savingStaff, setSavingStaff] = useState(false);
  const [togglingStaffId, setTogglingStaffId] = useState<string | null>(null);
  const [deletingStaffId, setDeletingStaffId] = useState<string | null>(null);
  const [staffMsg, setStaffMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Biaya Aplikasi / Transaksi recap state (Main store + all branches)
  const [feeConfig, setFeeConfig] = useState<ServiceFeeConfig>(() => normalizeServiceFeeConfig());
  const [billingRecap, setBillingRecap] = useState<BillingGroupSummary | null>(null);
  const [loadingBilling, setLoadingBilling] = useState(false);
  const [settlementNoteInput, setSettlementNoteInput] = useState('');
  const [confirmingSettlement, setConfirmingSettlement] = useState(false);
  const [billingNotice, setBillingNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [billingSyncNonce, setBillingSyncNonce] = useState(0);

  const rootStoreId = store?.parentStoreId || store?.id || storeId;
  const ownedStoreIds = useMemo(() => {
    const ids = new Set<number>([storeId]);
    if (store?.id) ids.add(store.id);
    for (const b of branches) ids.add(b.id);
    return Array.from(ids);
  }, [storeId, store?.id, branches]);

  useEffect(() => {
    setStaffTargetStoreId(storeId);
  }, [storeId]);

  const loadBranchesAndStaff = useCallback(async () => {
    const ownerUid = store?.ownerUserId || store?.userId || '';
    if (!rootStoreId) return;

    setLoadingBranches(true);
    setLoadingStaff(true);
    try {
      const [branchList, staffList, catList] = await Promise.all([
        dataRepository.listOwnerBranches(ownerUid, rootStoreId, staffToken).catch(() => []),
        dataRepository.listStoreStaffAccounts(rootStoreId, staffToken).catch(() => []),
        dataRepository.listBusinessCategories().catch(() => DEFAULT_BUSINESS_CATEGORIES),
      ]);
      setBranches(branchList);
      setStaffAccounts(staffList);
      if (catList.length > 0) setCategories(catList);
    } finally {
      setLoadingBranches(false);
      setLoadingStaff(false);
    }
  }, [store?.ownerUserId, store?.userId, rootStoreId, staffToken]);

  useEffect(() => {
    void loadBranchesAndStaff();
  }, [loadBranchesAndStaff]);

  const ownedStoresDirectory = useMemo(() => {
    const map = new Map<number, { id: number; name: string; branchLabel?: string }>();
    if (store?.id) {
      map.set(store.id, {
        id: store.id,
        name: store.name,
        branchLabel: store.branchLabel,
      });
    } else {
      map.set(storeId, { id: storeId, name: `Toko #${storeId}` });
    }
    for (const b of branches) {
      map.set(b.id, {
        id: b.id,
        name: b.name,
        branchLabel: b.branchLabel,
      });
    }
    return map;
  }, [store, storeId, branches]);

  const loadOwnerLowStockProducts = useCallback(async () => {
    if (ownedStoreIds.length === 0) return;
    setLoadingOwnerLowStock(true);
    try {
      const entries = await Promise.all(
        ownedStoreIds.map(async (sid) => {
          const list = await dataRepository
            .listProducts(sid, { includeInactive: true })
            .catch(() => [] as ProductRecord[]);
          return [sid, list] as const;
        })
      );
      setOwnerStoreProductsMap((prev) => {
        const next: Record<number, ProductRecord[]> = { ...prev };
        for (const [sid, list] of entries) {
          next[sid] = list;
        }
        return next;
      });
    } finally {
      setLoadingOwnerLowStock(false);
    }
  }, [ownedStoreIds]);

  useEffect(() => {
    void loadOwnerLowStockProducts();
  }, [loadOwnerLowStockProducts]);

  // Real-time listeners for orders & products across main + all branches, service fee config, and billing settlement
  useEffect(() => {
    const ownedSet = new Set(ownedStoreIds);
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail) return;
      if (
        detail.storeId === storeId &&
        (detail.topic === 'orders' || detail.topic === 'ratings' || detail.topic === 'products')
      ) {
        setSyncNonce((n) => n + 1);
      }
      if (ownedSet.has(detail.storeId) && detail.topic === 'products') {
        void dataRepository
          .listProducts(detail.storeId, { includeInactive: true })
          .then((list) => {
            setOwnerStoreProductsMap((prev) => ({ ...prev, [detail.storeId]: list }));
          })
          .catch(() => {});
      }
      if (ownedSet.has(detail.storeId) && detail.topic === 'orders') {
        setBillingSyncNonce((n) => n + 1);
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onSync);

    const unsubs: Array<() => void> = [];
    const safePush = (fn: (() => void) | null | undefined) => {
      if (typeof fn === 'function') unsubs.push(fn);
    };

    try {
      safePush(
        dataRepository.subscribeServiceFeeConfig((cfg) => {
          if (!cfg) return;
          setFeeConfig(cfg);
          setBillingSyncNonce((n) => n + 1);
        })
      );
    } catch {
      // Safe fallback
    }

    if (isFirebaseConfigured) {
      const bump = () => setSyncNonce((n) => n + 1);
      const bumpBilling = () => setBillingSyncNonce((n) => n + 1);
      try { safePush(subscribeStoreOrdersInFirestore(storeId, bump)); } catch { /* safe */ }
      for (const sid of ownedStoreIds) {
        let hadRemoteForStore = false;
        try {
          safePush(
            subscribeStoreProductsInFirestore(sid, (remoteList) => {
              if (remoteList.length > 0 || hadRemoteForStore) {
                hadRemoteForStore = true;
                setOwnerStoreProductsMap((prev) => ({ ...prev, [sid]: remoteList }));
                void dataRepository.syncProductsSnapshot(sid, remoteList).catch(() => {});
              }
              if (sid === storeId) {
                bump();
              }
            })
          );
        } catch {
          /* safe */
        }
      }
      try {
        safePush(
          subscribeStoreCategoriesInFirestore(storeId, (cats) => {
            setStoreCategories(Array.isArray(cats) ? cats : []);
          })
        );
      } catch { /* safe */ }
      try { safePush(subscribeStoreReviewsInFirestore(storeId, bump)); } catch { /* safe */ }
      try { safePush(subscribeStoreActivityInFirestore(storeId, bump)); } catch { /* safe */ }
      try { safePush(subscribeMultipleStoreOrdersInFirestore(ownedStoreIds, bumpBilling)); } catch { /* safe */ }
      try { safePush(subscribeBillingSettlementInFirestore(rootStoreId, bumpBilling)); } catch { /* safe */ }
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
      for (const unsub of unsubs) {
        try {
          unsub();
        } catch {
          // Ignore double-unsubscribe errors
        }
      }
    };
  }, [storeId, rootStoreId, ownedStoreIds]);

  const allOwnerLowStockItems = useMemo(() => {
    const items: Array<{
      storeId: number;
      storeName: string;
      branchLabel?: string;
      product: ProductRecord;
    }> = [];
    for (const sid of ownedStoreIds) {
      const meta = ownedStoresDirectory.get(sid);
      const list = ownerStoreProductsMap[sid] || [];
      for (const p of list) {
        if (Number(p.stockQty ?? 0) <= OWNER_LOW_STOCK_THRESHOLD) {
          items.push({
            storeId: sid,
            storeName: meta?.name || `Toko #${sid}`,
            branchLabel: meta?.branchLabel,
            product: p,
          });
        }
      }
    }
    return items.sort(
      (a, b) =>
        Number(a.product.stockQty ?? 0) - Number(b.product.stockQty ?? 0) ||
        a.storeName.localeCompare(b.storeName, 'id') ||
        a.product.name.localeCompare(b.product.name, 'id')
    );
  }, [ownedStoreIds, ownedStoresDirectory, ownerStoreProductsMap]);

  const ownerLowStockCount = allOwnerLowStockItems.length;
  const ownerOutOfStockCount = useMemo(
    () => allOwnerLowStockItems.filter((item) => Number(item.product.stockQty ?? 0) <= 0).length,
    [allOwnerLowStockItems]
  );

  const lowStockCountByStore = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const sid of ownedStoreIds) counts[sid] = 0;
    for (const item of allOwnerLowStockItems) {
      counts[item.storeId] = (counts[item.storeId] || 0) + 1;
    }
    return counts;
  }, [ownedStoreIds, allOwnerLowStockItems]);

  const filteredOwnerLowStockItems = useMemo(() => {
    const q = ownerLowStockSearch.trim().toLowerCase();
    return allOwnerLowStockItems.filter((item) => {
      if (ownerLowStockStoreFilter !== 'ALL' && item.storeId !== ownerLowStockStoreFilter) {
        return false;
      }
      const qty = Number(item.product.stockQty ?? 0);
      if (ownerLowStockStatusFilter === 'zero' && qty > 0) return false;
      if (ownerLowStockStatusFilter === 'low' && qty <= 0) return false;
      if (!q) return true;
      return (
        item.product.name.toLowerCase().includes(q) ||
        (item.product.brand || '').toLowerCase().includes(q) ||
        (item.product.barcode || '').toLowerCase().includes(q) ||
        item.storeName.toLowerCase().includes(q)
      );
    });
  }, [
    allOwnerLowStockItems,
    ownerLowStockStoreFilter,
    ownerLowStockStatusFilter,
    ownerLowStockSearch,
  ]);

  const handleOwnerQuickRestock = async (
    targetStoreId: number,
    product: ProductRecord,
    rawNextStock: number
  ) => {
    const rowKey = `${targetStoreId}:${product.id}`;
    const nextStock = Math.max(0, Math.round(Number(rawNextStock) || 0));
    setOwnerLowStockSavingKey(rowKey);
    setOwnerLowStockNotice(null);
    try {
      const origPrice =
        product.originalPrice && product.originalPrice > 0
          ? product.originalPrice
          : product.storePrice;
      const updated = await dataRepository.updateInventory(
        targetStoreId,
        product.id,
        product.storePrice,
        nextStock,
        {
          originalPrice: origPrice,
          discountType: product.discountType || 'none',
          discountValue: product.discountValue || 0,
        }
      );
      if (!updated) throw new Error('Produk tidak ditemukan.');

      if (
        targetStoreId === storeId &&
        staffToken &&
        staffToken !== 'offline-staff' &&
        staffToken !== 'offline-owner' &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        try {
          await fetch(`/api/staff/products/${product.id}/inventory`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({
              originalPrice: origPrice,
              discountType: product.discountType || 'none',
              discountValue: product.discountValue || 0,
              storePrice: product.storePrice,
              stockQty: nextStock,
            }),
          });
        } catch {
          // Offline safe
        }
      }

      setOwnerStoreProductsMap((prev) => ({
        ...prev,
        [targetStoreId]: (prev[targetStoreId] || []).map((p) =>
          p.id === updated.id ? updated : p
        ),
      }));
      setOwnerLowStockDrafts((prev) => {
        const next = { ...prev };
        delete next[rowKey];
        return next;
      });
      dispatchLocalStoreSync('products', targetStoreId, 'owner_low_stock_restock');
      setOwnerLowStockNotice({
        type: 'ok',
        text:
          nextStock > OWNER_LOW_STOCK_THRESHOLD
            ? `Stok ${updated.name} diperbarui menjadi ${updated.stockQty} pcs (otomatis keluar dari Stok Menipis).`
            : `Stok ${updated.name} diperbarui menjadi ${updated.stockQty} pcs.`,
      });
    } catch {
      setOwnerLowStockNotice({
        type: 'err',
        text: 'Gagal memperbarui stok produk. Silakan coba lagi.',
      });
    } finally {
      setOwnerLowStockSavingKey(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    dataRepository
      .listCategoriesForStaff(storeId)
      .then((cats) => {
        if (!cancelled) setStoreCategories(cats);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [storeId, syncNonce]);

  const loadOwnerBillingRecap = useCallback(async () => {
    const ownerStoreRef: StorePublicInfo = store || {
      id: storeId,
      store_id: storeId,
      userId: 'owner',
      name: `Toko #${storeId}`,
      isActive: true,
      isRegistered: true,
      isSubscriptionValid: true,
      adMode: 'developer',
      isAdPackageValid: true,
      blockReason: '',
    };
    setLoadingBilling(true);
    try {
      const res = await dataRepository.fetchOwnerBillingRecap(ownerStoreRef, branches, staffToken);
      setFeeConfig(res.config);
      setBillingRecap(res.recap);
    } catch {
      // keep existing recap on transient failure
    } finally {
      setLoadingBilling(false);
    }
  }, [store, storeId, branches, staffToken]);

  useEffect(() => {
    void loadOwnerBillingRecap();
  }, [loadOwnerBillingRecap, billingSyncNonce]);

  useEffect(() => {
    let cancelled = false;
    const loadReport = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const canFetchServer =
          Boolean(staffToken && staffToken !== 'offline-staff' && staffToken !== 'offline-owner') &&
          (typeof navigator === 'undefined' || navigator.onLine !== false);

        const [deviceReport, serverReport] = await Promise.all([
          getDeviceDashboardReport(storeId, filter, customDate, staffToken),
          canFetchServer
            ? fetch(
                `/api/dashboard/report?filter=${encodeURIComponent(filter)}&date=${encodeURIComponent(customDate || '')}`,
                { headers: { Authorization: `Bearer ${staffToken}` } }
              )
                .then(async (res) => {
                  if (!res.ok) return null;
                  const parsed = await safeParseJsonResponse<{ report?: DashboardReport }>(res);
                  return parsed.data?.report || null;
                })
                .catch(() => null)
            : Promise.resolve(null),
        ]);

        let mergedReport: DashboardReport = deviceReport;
        if (serverReport) {
          const useServerBrandSales =
            serverReport.brandSalesSummary.totalTransactions > deviceReport.brandSalesSummary.totalTransactions;
          const useServerSatisfaction =
            serverReport.satisfaction.totalRatings >= deviceReport.satisfaction.totalRatings;

          mergedReport = {
            ...deviceReport,
            consumerActivity: {
              totalAppSessions: Math.max(
                deviceReport.consumerActivity.totalAppSessions,
                serverReport.consumerActivity.totalAppSessions
              ),
              totalSearches: Math.max(
                deviceReport.consumerActivity.totalSearches,
                serverReport.consumerActivity.totalSearches
              ),
              totalProductViews: Math.max(
                deviceReport.consumerActivity.totalProductViews,
                serverReport.consumerActivity.totalProductViews
              ),
              zeroResultSearches:
                serverReport.consumerActivity.zeroResultSearches.length >=
                deviceReport.consumerActivity.zeroResultSearches.length
                  ? serverReport.consumerActivity.zeroResultSearches
                  : deviceReport.consumerActivity.zeroResultSearches,
            },
            satisfaction: useServerSatisfaction ? serverReport.satisfaction : deviceReport.satisfaction,
            brandSalesSummary: useServerBrandSales
              ? serverReport.brandSalesSummary
              : deviceReport.brandSalesSummary,
            brandSalesReport: useServerBrandSales
              ? serverReport.brandSalesReport
              : deviceReport.brandSalesReport,
          };
        }

        if (!cancelled) {
          setReport(mergedReport);
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(tr(err?.message || copy.loadError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    loadReport();
    return () => {
      cancelled = true;
    };
  }, [storeId, filter, customDate, staffToken, syncNonce, tr, copy.loadError]);

  const handleCaptureBranchGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setBranchMsg({ type: 'err', text: ex.errGpsUnavailable });
      return;
    }
    setLocatingBranchGps(true);
    setBranchMsg(null);

    const onPosSuccess = (pos: GeolocationPosition) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      saveCachedGpsCoords(lat, lng);
      setBranchLat(String(lat));
      setBranchLng(String(lng));
      setLocatingBranchGps(false);
    };

    const onPosFailure = () => {
      setBranchMsg({
        type: 'err',
        text: ex.errGpsCapture,
      });
      setLocatingBranchGps(false);
    };

    try {
      navigator.geolocation.getCurrentPosition(
        onPosSuccess,
        (err) => {
          if (err.code !== err.PERMISSION_DENIED) {
            try {
              navigator.geolocation.getCurrentPosition(
                onPosSuccess,
                onPosFailure,
                { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
              );
              return;
            } catch {
              // Fall through
            }
          }
          onPosFailure();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } catch {
      onPosFailure();
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !staffToken) return;
    setBranchMsg(null);
    const lat = Number(branchLat.replace(',', '.'));
    const lng = Number(branchLng.replace(',', '.'));
    if (!branchLabel.trim() || !branchAddress.trim() || !branchCity.trim()) {
      setBranchMsg({ type: 'err', text: ex.errBranchFieldsRequired });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setBranchMsg({ type: 'err', text: ex.errBranchCoordsInvalid });
      return;
    }
    setCreatingBranch(true);
    try {
      const parentRef = branches.find((b) => !b.isBranch) || store;
      const newBranch = await dataRepository.createOwnerBranch(parentRef, staffToken, {
        branchLabel: branchLabel.trim(),
        address: branchAddress.trim(),
        province: branchProvince,
        city: branchCity.trim(),
        businessCategory: branchCategory,
        latitude: lat,
        longitude: lng,
      });
      setBranches((prev) => [...prev, newBranch]);
      setBranchLabel('');
      setBranchAddress('');
      setBranchLat('');
      setBranchLng('');
      setShowBranchForm(false);
      setBranchMsg({ type: 'ok', text: ex.okBranchCreated(newBranch.name) });
    } catch (err: any) {
      setBranchMsg({ type: 'err', text: err?.message ? tr(err.message) : ex.errBranchCreate });
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleCreateStaffAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffToken) return;
    setStaffMsg(null);
    if (staffName.trim().length < 2 || staffUserId.trim().length < 2 || staffPassword.length < 4) {
      setStaffMsg({
        type: 'err',
        text: ex.errStaffFieldsRequired,
      });
      return;
    }
    setSavingStaff(true);
    try {
      const created = await dataRepository.createStoreStaffAccount(
        {
          storeId: staffTargetStoreId || storeId,
          parentStoreId: store?.parentStoreId || store?.id || storeId,
          name: staffName.trim(),
          userId: staffUserId.trim(),
          password: staffPassword,
          role: staffRole,
        },
        staffToken
      );
      setStaffAccounts((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setStaffName('');
      setStaffUserId('');
      setStaffPassword('');
      setShowStaffForm(false);
      const roleLabel = created.role === 'sprinter' ? ex.roleSprinter : ex.roleKasir;
      setStaffMsg({
        type: 'ok',
        text: ex.okStaffCreated(roleLabel, created.name, created.userId),
      });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message ? tr(err.message) : ex.errStaffCreate });
    } finally {
      setSavingStaff(false);
    }
  };

  const handleToggleStaffAccountActive = async (acc: StoreStaffAccount) => {
    if (!staffToken) return;
    const nextActive = !acc.isActive;
    setTogglingStaffId(acc.id);
    setStaffMsg(null);
    try {
      await dataRepository.toggleStoreStaffAccountActive(acc.id, nextActive, staffToken);
      setStaffAccounts((prev) =>
        prev.map((s) => (s.id === acc.id ? { ...s, isActive: nextActive } : s))
      );
      setStaffMsg({
        type: 'ok',
        text: ex.okStaffStatusChanged(acc.name, nextActive),
      });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message ? tr(err.message) : ex.errStaffToggle });
    } finally {
      setTogglingStaffId(null);
    }
  };

  const handleDeleteStaffAccount = async (acc: StoreStaffAccount) => {
    if (!staffToken) return;
    setDeletingStaffId(acc.id);
    setStaffMsg(null);
    try {
      await dataRepository.deleteStoreStaffAccount(acc.id, staffToken);
      setStaffAccounts((prev) => prev.filter((s) => s.id !== acc.id));
      setStaffMsg({ type: 'ok', text: ex.okStaffDeleted(acc.name) });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message ? tr(err.message) : ex.errStaffDelete });
    } finally {
      setDeletingStaffId(null);
    }
  };

  const handleConfirmOwnerSettlement = async () => {
    if (!billingRecap || confirmingSettlement) return;
    setConfirmingSettlement(true);
    setBillingNotice(null);
    try {
      const saved = await dataRepository.confirmOwnerBillingSettlement(
        rootStoreId,
        storeId,
        staffToken || 'offline-owner',
        {
          totalTransactions: billingRecap.totalTransactions,
          totalServiceFee: billingRecap.totalServiceFee,
          totalDeveloperShare: billingRecap.totalDeveloperShare,
          totalStoreShare: billingRecap.totalStoreShare,
          settledUntilAt: billingRecap.settlement?.settledUntilAt || '',
        },
        settlementNoteInput
      );
      setBillingRecap((prev) =>
        prev
          ? {
              ...prev,
              settlementStatus: saved.status,
              settlement: saved,
            }
          : prev
      );
      setSettlementNoteInput('');
      setBillingNotice({
        type: 'ok',
        text: ex.okSettlementSent,
      });
      setBillingSyncNonce((n) => n + 1);
    } catch (err: any) {
      setBillingNotice({
        type: 'err',
        text: err?.message ? tr(err.message) : ex.errSettlementSent,
      });
    } finally {
      setConfirmingSettlement(false);
    }
  };

  const filteredBrandRows = useMemo(() => {
    const rows = report?.brandSalesReport || [];
    const q = brandQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (b) =>
        b.brand.toLowerCase().includes(q) ||
        b.products.some((p) => p.productName.toLowerCase().includes(q))
    );
  }, [report, brandQuery]);

  const activePeriodLabel =
    filter === 'custom' && customDate ? copy.customDateTitle(customDate) : copy.filterTitles[filter];

  const activePeriodShortLabel =
    filter === 'today'
      ? copy.tabToday
      : filter === 'week'
        ? copy.tabWeek
        : filter === 'month'
          ? copy.tabMonth
          : customDate || copy.tabCustom;

  const sprinterCount = useMemo(
    () => staffAccounts.filter((a) => a.role === 'sprinter').length,
    [staffAccounts]
  );
  const kasirCount = useMemo(
    () => staffAccounts.filter((a) => a.role !== 'sprinter').length,
    [staffAccounts]
  );

  const renderPeriodFilterBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-100">
      <span className="text-xs font-bold text-[#475569]">{activePeriodLabel}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: 'today', label: copy.tabToday },
            { key: 'week', label: copy.tabWeek },
            { key: 'month', label: copy.tabMonth },
            { key: 'custom', label: copy.tabCustom },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              filter === item.key
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-xs'
                : 'bg-[#F0F9FF] border border-sky-200 text-[#475569] hover:bg-[#E0F2FE] hover:text-[#1E293B]'
            }`}
          >
            {item.label}
          </button>
        ))}

        {filter === 'custom' && (
          <label className="inline-flex items-center gap-1.5 bg-white border border-sky-200 rounded-full px-3 min-h-[34px]">
            <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="text-xs font-mono text-[#1E293B] bg-transparent focus:outline-none"
            />
          </label>
        )}
      </div>
    </div>
  );

  const billingStatusBadge = billingRecap ? (
    billingRecap.settlementStatus === 'pending_verification' ? (
      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-[11px] font-bold text-amber-900">
        {ex.badgePendingVerification}
      </span>
    ) : billingRecap.dueStatus === 'overdue' ? (
      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-800">
        {ex.badgeOverdue(billingRecap.maxLateDays)}
      </span>
    ) : billingRecap.totalTransactions === 0 ? (
      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800">
        {ex.badgeSettled}
      </span>
    ) : (
      <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
        {ex.badgeDaysLeft(billingRecap.daysRemaining)}
      </span>
    )
  ) : (
    <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
      {ex.badgeLocations(Math.max(1, branches.length))}
    </span>
  );

  return (
    <div className="space-y-3.5 pb-12">
      {/* 0. STOK BARANG MENIPIS (<= 10 PCS) — INDIKATOR MERAH OTOMATIS REAL-TIME */}
      <OwnerAccordionCard
        isOpen={openSections.lowStock}
        onToggle={() => toggleSection('lowStock')}
        icon={
          ownerLowStockCount > 0 ? (
            <AlertTriangle className="w-5 h-5" />
          ) : (
            <Package className="w-5 h-5" />
          )
        }
        iconContainerClassName={
          ownerLowStockCount > 0
            ? 'bg-[#9E1B24] border border-[#7F151C] text-white shadow-xs'
            : 'bg-[#E0F2FE] border border-sky-200 text-[#0284C7]'
        }
        cardClassName={
          ownerLowStockCount > 0
            ? 'bg-rose-50/95 rounded-3xl border-2 border-[#9E1B24] shadow-[0_14px_34px_rgba(158,27,36,0.16)] overflow-hidden min-w-0'
            : 'bg-white/95 rounded-3xl border border-sky-200 shadow-[0_14px_36px_rgba(148,163,184,0.14)] overflow-hidden min-w-0'
        }
        title="Stok Barang Menipis"
        badge={
          ownerLowStockCount > 0 ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#9E1B24] text-white font-mono text-[11px] font-black tabular-nums">
              {ownerLowStockCount}
            </span>
          ) : undefined
        }
        summary={
          ownerLowStockCount > 0
            ? `${ownerLowStockCount} produk dengan stok ≤ ${OWNER_LOW_STOCK_THRESHOLD} pcs (${ownerOutOfStockCount} habis) di ${ownedStoreIds.length} toko — ketuk untuk restock`
            : loadingOwnerLowStock
              ? 'Memeriksa stok produk di seluruh toko...'
              : `Seluruh produk di ${ownedStoreIds.length} toko memiliki stok > ${OWNER_LOW_STOCK_THRESHOLD} pcs`
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={ownerLowStockSearch}
              onChange={(e) => setOwnerLowStockSearch(e.target.value)}
              placeholder="Cari produk, brand, SKU, atau nama toko..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-[#1E293B] focus:outline-none focus:border-[#9E1B24]"
            />
          </div>
          <button
            type="button"
            disabled={loadingOwnerLowStock}
            onClick={() => void loadOwnerLowStockProducts()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#1E293B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOwnerLowStock ? 'animate-spin' : ''}`} />
            <span>Segarkan Stok</span>
          </button>
        </div>

        {/* Filter cepat per toko & status stok */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOwnerLowStockStoreFilter('ALL')}
            className={`min-h-[34px] px-3 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors tabular-nums ${
              ownerLowStockStoreFilter === 'ALL'
                ? 'bg-[#9E1B24] border-[#9E1B24] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Semua Toko ({ownerLowStockCount})
          </button>
          {ownedStoreIds.map((sid) => {
            const meta = ownedStoresDirectory.get(sid);
            const cnt = lowStockCountByStore[sid] || 0;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => setOwnerLowStockStoreFilter(sid)}
                className={`min-h-[34px] px-3 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                  ownerLowStockStoreFilter === sid
                    ? 'bg-[#9E1B24] border-[#9E1B24] text-white'
                    : cnt > 0
                      ? 'bg-rose-50 border-rose-200 text-[#9E1B24] hover:bg-rose-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {meta?.name || `Toko #${sid}`}
                {cnt > 0 ? ` (${cnt})` : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `Semua ≤ ${OWNER_LOW_STOCK_THRESHOLD} pcs` },
              { key: 'zero', label: `Habis 0 (${ownerOutOfStockCount})` },
              {
                key: 'low',
                label: `1–${OWNER_LOW_STOCK_THRESHOLD} pcs (${Math.max(
                  0,
                  ownerLowStockCount - ownerOutOfStockCount
                )})`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setOwnerLowStockStatusFilter(opt.key)}
              className={`min-h-[32px] px-3 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                ownerLowStockStatusFilter === opt.key
                  ? 'bg-slate-800 border-slate-800 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {ownerLowStockNotice && (
          <div
            className={`p-3 rounded-2xl border text-xs font-semibold ${
              ownerLowStockNotice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {ownerLowStockNotice.text}
          </div>
        )}

        {filteredOwnerLowStockItems.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-1.5">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <p className="font-display text-sm font-extrabold text-[#1E293B]">
              {ownerLowStockCount === 0
                ? 'Semua stok barang aman'
                : 'Tidak ada produk menipis pada filter ini'}
            </p>
            <p className="text-xs text-slate-500">
              {ownerLowStockCount === 0
                ? `Seluruh produk saat ini memiliki stok lebih dari ${OWNER_LOW_STOCK_THRESHOLD} pcs.`
                : 'Ubah filter toko atau pencarian untuk melihat item lainnya.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-0.5">
            {filteredOwnerLowStockItems.map((item) => {
              const rowKey = `${item.storeId}:${item.product.id}`;
              const currentQty = Math.max(0, Math.round(Number(item.product.stockQty ?? 0)));
              const draftVal = ownerLowStockDrafts[rowKey] ?? String(currentQty);
              const isSaving = ownerLowStockSavingKey === rowKey;
              const isZero = currentQty <= 0;

              return (
                <div
                  key={rowKey}
                  className={`rounded-2xl bg-white border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    isZero ? 'border-rose-300' : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold tabular-nums ${
                          isZero ? 'bg-[#9E1B24] text-white' : 'bg-rose-100 text-[#9E1B24]'
                        }`}
                      >
                        {isZero ? 'Habis · 0 pcs' : `Sisa ${currentQty} pcs`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-bold">
                        {item.storeName}
                        {item.branchLabel ? ` · ${item.branchLabel}` : ''}
                      </span>
                      {item.product.brand && (
                        <span className="text-[11px] font-bold text-[#0369A1]">
                          {item.product.brand}
                        </span>
                      )}
                      {item.product.barcode && (
                        <span className="text-[11px] font-mono text-slate-500">
                          SKU: {item.product.barcode}
                        </span>
                      )}
                    </div>
                    <p className="font-display text-sm font-extrabold text-[#1E293B] break-words">
                      {item.product.name}
                      {item.product.variant ? ` · ${item.product.variant}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Harga toko:{' '}
                      <strong className="text-emerald-700">
                        {formatRupiah(item.product.storePrice)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        void handleOwnerQuickRestock(item.storeId, item.product, currentQty + 10)
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold cursor-pointer disabled:opacity-50 tabular-nums"
                    >
                      +10
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        void handleOwnerQuickRestock(item.storeId, item.product, currentQty + 20)
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-extrabold cursor-pointer disabled:opacity-50 tabular-nums"
                    >
                      +20
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={draftVal}
                      onChange={(e) =>
                        setOwnerLowStockDrafts((prev) => ({
                          ...prev,
                          [rowKey]: e.target.value,
                        }))
                      }
                      aria-label={`Stok baru untuk ${item.product.name}`}
                      className="w-20 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-[#1E293B] text-center focus:outline-none focus:border-[#0284C7]"
                    />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        void handleOwnerQuickRestock(
                          item.storeId,
                          item.product,
                          Math.max(0, Number(draftVal) || 0)
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>{isSaving ? 'Menyimpan...' : 'Update Stok'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </OwnerAccordionCard>

      {/* 1. BIAYA APLIKASI / TRANSAKSI (COLLAPSIBLE, DEFAULT CLOSED) */}
      <OwnerAccordionCard
        isOpen={openSections.billing}
        onToggle={() => toggleSection('billing')}
        icon={<Wallet className="w-5 h-5" />}
        iconContainerClassName="bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7] border border-sky-200 text-[#0369A1]"
        title={ex.billingTitle}
        badge={billingStatusBadge}
        summary={
          billingRecap
            ? ex.billingSummary(
                billingRecap.totalTransactions,
                formatRupiah(billingRecap.totalServiceFee),
                billingRecap.branches.length
              )
            : loadingBilling
              ? ex.billingSummaryLoading
              : ex.billingSummaryRate(formatRupiah(feeConfig.totalFee))
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#475569]">
            {ex.billingIntro(
              formatRupiah(feeConfig.totalFee),
              formatRupiah(feeConfig.developerShare),
              formatRupiah(feeConfig.storeShare)
            )}
          </p>

          <button
            type="button"
            disabled={loadingBilling}
            onClick={() => void loadOwnerBillingRecap()}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingBilling ? 'animate-spin' : ''}`} />
            <span>{ex.refreshBillingBtn}</span>
          </button>
        </div>

        {/* Batas Maksimal Keterlambatan 30 Hari */}
        {billingRecap && (
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              billingRecap.dueStatus === 'overdue'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : billingRecap.dueStatus === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : billingRecap.totalTransactions === 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-[#F0F9FF] border-sky-200 text-[#1E293B]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-sm font-extrabold">
                {billingRecap.dueStatus === 'overdue' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                ) : billingRecap.dueStatus === 'warning' ? (
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>
                  {billingRecap.dueStatus === 'overdue'
                    ? ex.dueOverdue(billingRecap.maxLateDays, billingRecap.daysElapsed)
                    : billingRecap.dueStatus === 'warning'
                      ? ex.dueWarning(billingRecap.maxLateDays, billingRecap.daysRemaining)
                      : billingRecap.totalTransactions === 0
                        ? ex.dueNone
                        : ex.dueNormal(
                            billingRecap.maxLateDays,
                            billingRecap.daysElapsed,
                            billingRecap.daysRemaining
                          )}
                </span>
              </div>

              {billingRecap.oldestUnpaidAt && (
                <span className="text-xs font-mono font-semibold opacity-80">
                  {ex.periodLabel}{' '}
                  {new Date(billingRecap.oldestUnpaidAt).toLocaleDateString(locale, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {billingRecap.latestUnpaidAt &&
                  billingRecap.latestUnpaidAt !== billingRecap.oldestUnpaidAt
                    ? ` – ${new Date(billingRecap.latestUnpaidAt).toLocaleDateString(locale, {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}`
                    : ''}
                </span>
              )}
            </div>

            {billingRecap.totalTransactions > 0 && (
              <div className="w-full h-2.5 rounded-full bg-white/80 border border-black/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    billingRecap.dueStatus === 'overdue'
                      ? 'bg-rose-500'
                      : billingRecap.dueStatus === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-sky-500'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (billingRecap.daysElapsed / Math.max(1, billingRecap.maxLateDays)) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            )}
          </div>
        )}

        {billingNotice && (
          <div
            className={`p-3 rounded-2xl border text-xs sm:text-sm font-semibold ${
              billingNotice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {billingNotice.text}
          </div>
        )}

        {billingRecap && (
          <>
            {/* 4 KPI Rekap Biaya Aplikasi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                  <span>{ex.kpiTotalTxTitle}</span>
                  <Receipt className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {billingRecap.totalTransactions}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {ex.cashLabel}: <strong>{billingRecap.cashCount}</strong> · {ex.bankLabel}:{' '}
                  <strong>{billingRecap.bankCount}</strong> · {ex.ewalletLabel}:{' '}
                  <strong>{billingRecap.ewalletCount}</strong>
                </p>
              </div>

              <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0369A1]">
                  <span>{ex.kpiTotalAppFeeTitle}</span>
                  <CreditCard className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#0369A1] tabular-nums">
                  {formatRupiah(billingRecap.totalServiceFee)}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {ex.kpiPerTxMult(formatRupiah(feeConfig.totalFee), billingRecap.totalTransactions)}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFFDF5] border border-amber-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#92400E]">
                  <span>{ex.kpiDevShareTitle}</span>
                  <Banknote className="w-4 h-4 text-amber-600" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#92400E] tabular-nums">
                  {formatRupiah(billingRecap.totalDeveloperShare)}
                </p>
                <p className="text-[11px] text-[#78350F]">
                  {ex.kpiPerTx(formatRupiah(feeConfig.developerShare))}
                </p>
              </div>

              <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                  <span>{ex.kpiStoreShareTitle}</span>
                  <Award className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-emerald-800 tabular-nums">
                  {formatRupiah(billingRecap.totalStoreShare)}
                </p>
                <p className="text-[11px] text-emerald-700">
                  {ex.kpiPerTx(formatRupiah(feeConfig.storeShare))}
                </p>
              </div>
            </div>

            {/* Rincian Per Lokasi (Toko Utama + Seluruh Cabang) */}
            {billingRecap.branches.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-sky-200">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                      <th className="py-2.5 px-3.5">{ex.thBranchLocation}</th>
                      <th className="py-2.5 px-3 text-right">{ex.cashLabel}</th>
                      <th className="py-2.5 px-3 text-right">{ex.bankLabel}</th>
                      <th className="py-2.5 px-3 text-right">{ex.ewalletLabel}</th>
                      <th className="py-2.5 px-3 text-right">{ex.thTotalTx}</th>
                      <th className="py-2.5 px-3.5 text-right">{ex.thAppFee}</th>
                      <th className="py-2.5 px-3.5 text-right">{ex.thDevShare}</th>
                      <th className="py-2.5 px-3.5 text-right">{ex.thStoreShare}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {billingRecap.branches.map((br) => (
                      <tr key={br.storeId} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3.5 font-semibold text-[#1E293B]">
                          <span>{br.storeName}</span>
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {br.isBranch ? ex.badgeBranch : ex.badgeMain}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {br.cashCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {br.bankCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {br.ewalletCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#1E293B]">
                          {br.totalTransactions}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold tabular-nums text-[#0369A1]">
                          {formatRupiah(br.totalServiceFee)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-semibold tabular-nums text-[#92400E]">
                          {formatRupiah(br.totalDeveloperShare)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-semibold tabular-nums text-emerald-700">
                          {formatRupiah(br.totalStoreShare)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Status & Konfirmasi Pelunasan Owner */}
            <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {billingRecap.settlementStatus === 'pending_verification' ? (
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold">
                    <Clock className="w-3.5 h-3.5" />
                    {ex.statusPendingVerification}
                  </span>
                  <p className="text-xs text-[#475569]">
                    {ex.confirmedAtPrefix}{' '}
                    {billingRecap.settlement?.confirmedAt
                      ? new Date(billingRecap.settlement.confirmedAt).toLocaleString(locale)
                      : '-'}
                    {billingRecap.settlement?.ownerNote
                      ? ` · ${ex.notePrefix} "${billingRecap.settlement.ownerNote}"`
                      : ''}
                  </p>
                </div>
              ) : billingRecap.totalTransactions === 0 ? (
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ex.statusSettledEmpty}
                  </span>
                  {billingRecap.settlement?.verifiedAt && (
                    <p className="text-xs text-[#475569]">
                      {ex.verifiedAtPrefix}{' '}
                      {new Date(billingRecap.settlement.verifiedAt).toLocaleString(locale)}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex-1 space-y-1">
                    <p className="text-xs font-bold text-[#1E293B]">
                      {ex.settlementTitle(formatRupiah(billingRecap.totalDeveloperShare))}
                    </p>
                    <input
                      type="text"
                      value={settlementNoteInput}
                      onChange={(e) => setSettlementNoteInput(e.target.value)}
                      placeholder={ex.settlementPlaceholder}
                      maxLength={250}
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm text-[#1E293B]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={confirmingSettlement}
                    onClick={() => void handleConfirmOwnerSettlement()}
                    className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0 btn-pastel-spring"
                  >
                    {confirmingSettlement ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>{ex.confirmSettlementBtn}</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </OwnerAccordionCard>

      {/* 2. CABANG TOKO & 3. AKUN SPRINTER & PEGAWAI (COLLAPSIBLE, DEFAULT CLOSED) */}
      {store && staffToken && (
        <>
          <OwnerAccordionCard
            isOpen={openSections.branches}
            onToggle={() => toggleSection('branches')}
            icon={<GitBranch className="w-5 h-5" />}
            iconContainerClassName="bg-[#E0F2FE] border border-sky-200 text-[#0284C7]"
            title={ex.branchesTitle}
            badge={
              <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
                {ex.badgeLocations(branches.length || 1)}
              </span>
            }
            summary={ex.branchesSummaryActive(store.name)}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569]">{ex.branchesDesc}</p>
              <button
                type="button"
                onClick={() => setShowBranchForm((v) => !v)}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <Plus className="w-4 h-4" />
                <span>{showBranchForm ? ex.closeFormBtn : ex.addBranchBtn}</span>
              </button>
            </div>

            {branchMsg && (
              <div
                className={`p-3 rounded-2xl border text-xs font-semibold ${
                  branchMsg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {branchMsg.text}
              </div>
            )}

            {showBranchForm && (
              <form
                onSubmit={handleCreateBranch}
                className="rounded-2xl bg-[#F0F9FF]/70 border border-sky-200 p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {ex.branchLabelInput}
                    </label>
                    <input
                      type="text"
                      required
                      value={branchLabel}
                      onChange={(e) => setBranchLabel(e.target.value)}
                      placeholder={ex.branchLabelPlaceholder}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {ex.branchCatInput}
                    </label>
                    <select
                      value={branchCategory}
                      onChange={(e) => setBranchCategory(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {localizeBusinessCategoryName(cat.name, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {ex.branchProvInput}
                    </label>
                    <select
                      value={branchProvince}
                      onChange={(e) => setBranchProvince(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    >
                      {INDONESIA_PROVINCES.map((prov) => (
                        <option key={prov} value={prov}>
                          {prov}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {ex.branchCityInput}
                    </label>
                    <input
                      type="text"
                      required
                      value={branchCity}
                      onChange={(e) => setBranchCity(e.target.value)}
                      placeholder={ex.branchCityPlaceholder}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {ex.branchAddressInput}
                  </label>
                  <input
                    type="text"
                    required
                    value={branchAddress}
                    onChange={(e) => setBranchAddress(e.target.value)}
                    placeholder={ex.branchAddressPlaceholder}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E293B]">{ex.branchGpsLabel}</span>
                    <button
                      type="button"
                      disabled={locatingBranchGps}
                      onClick={handleCaptureBranchGps}
                      className="min-h-[36px] px-3 py-1 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {locatingBranchGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" />
                      )}
                      {ex.captureGpsBtn}
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 font-medium">
                    Pastikan perangkat berada tepat di area cabang toko saat mengambil koordinat GPS agar akurat di pencarian Toko Terdekat.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={branchLat}
                      onChange={(e) => setBranchLat(e.target.value)}
                      placeholder="Latitude (-6.200000)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-sky-200 bg-white text-xs font-mono text-[#1E293B]"
                    />
                    <input
                      type="text"
                      required
                      value={branchLng}
                      onChange={(e) => setBranchLng(e.target.value)}
                      placeholder="Longitude (106.816666)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-sky-200 bg-white text-xs font-mono text-[#1E293B]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={creatingBranch}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {creatingBranch && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {ex.saveBranchBtn}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {loadingBranches && branches.length === 0 ? (
                <p className="text-xs text-[#475569] py-2">{ex.loadingBranches}</p>
              ) : (
                (branches.length > 0 ? branches : [store]).map((branch) => {
                  const isCurrent = branch.id === storeId;
                  return (
                    <div
                      key={branch.id}
                      className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${
                        isCurrent
                          ? 'bg-[#E0F2FE]/70 border-sky-300'
                          : 'bg-[#F8FAFC] border-sky-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#0284C7] shrink-0" />
                          <span className="font-display font-extrabold text-sm text-[#1E293B]">
                            {branch.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[11px] font-bold text-[#0369A1]">
                            {branch.isBranch ? ex.badgeBranch : ex.badgeHQ}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5">
                          {[
                            branch.city,
                            branch.province,
                            localizeBusinessCategoryName(branch.businessCategory, language),
                          ]
                            .filter(Boolean)
                            .join(' · ') || ex.storeLocFallback}
                        </p>
                      </div>
                      {onSwitchStore && !isCurrent ? (
                        <button
                          type="button"
                          onClick={() => onSwitchStore(branch)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white border border-sky-200 hover:bg-[#F0F9FF] text-xs font-bold text-[#0369A1] cursor-pointer"
                        >
                          {ex.manageBranchBtn}
                        </button>
                      ) : (
                        <span className="text-xs font-extrabold text-emerald-700 px-2.5">
                          {ex.currentlyOpenLabel}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </OwnerAccordionCard>

          {/* 3. AKUN SPRINTER & PEGAWAI TOKO (COLLAPSIBLE, DEFAULT CLOSED) */}
          <OwnerAccordionCard
            isOpen={openSections.staff}
            onToggle={() => toggleSection('staff')}
            icon={<UserCheck className="w-5 h-5" />}
            iconContainerClassName="bg-[#ECFDF5] border border-emerald-200 text-emerald-700"
            title={ex.staffTitle}
            badge={
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                {ex.badgeAccounts(staffAccounts.length)}
              </span>
            }
            summary={ex.staffSummary(sprinterCount, kasirCount)}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569]">{ex.staffDesc}</p>
              <button
                type="button"
                onClick={() => setShowStaffForm((v) => !v)}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <UserPlus className="w-4 h-4" />
                <span>{showStaffForm ? ex.closeFormBtn : ex.addAccountBtn}</span>
              </button>
            </div>

            {staffAccounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'all', label: ex.filterAll(staffAccounts.length) },
                  {
                    id: 'sprinter',
                    label: ex.filterSprinter(staffAccounts.filter((a) => a.role === 'sprinter').length),
                  },
                  {
                    id: 'staff',
                    label: ex.filterStaff(staffAccounts.filter((a) => a.role !== 'sprinter').length),
                  },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStaffFilter(tab.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      staffFilter === tab.id
                        ? 'bg-[#0369A1] text-white border-[#0369A1]'
                        : 'bg-[#F8FAFC] text-[#475569] border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {staffMsg && (
              <div
                className={`p-3 rounded-2xl border text-xs font-semibold ${
                  staffMsg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {staffMsg.text}
              </div>
            )}

            {showStaffForm && (
              <form
                onSubmit={handleCreateStaffAccount}
                className="rounded-2xl bg-[#ECFDF5]/70 border border-emerald-200 p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                    {ex.chooseRoleLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStaffRole('sprinter')}
                      className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        staffRole === 'sprinter'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-[#1E293B] border-sky-200 hover:bg-emerald-50'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">{ex.sprinterRoleTitle}</span>
                      <span
                        className={`block text-[11px] ${
                          staffRole === 'sprinter' ? 'text-emerald-100' : 'text-[#64748B]'
                        }`}
                      >
                        {ex.sprinterRoleDesc}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffRole('staff')}
                      className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        staffRole === 'staff'
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-white text-[#1E293B] border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">{ex.kasirRoleTitle}</span>
                      <span
                        className={`block text-[11px] ${
                          staffRole === 'staff' ? 'text-sky-100' : 'text-[#64748B]'
                        }`}
                      >
                        {ex.kasirRoleDesc}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {staffRole === 'sprinter' ? ex.sprinterNameLabel : ex.staffNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder={
                        staffRole === 'sprinter' ? ex.sprinterNamePh : ex.staffNamePh
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {ex.assignBranchLabel}
                    </label>
                    <select
                      value={staffTargetStoreId}
                      onChange={(e) => setStaffTargetStoreId(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    >
                      {(branches.length > 0 ? branches : [store]).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {staffRole === 'sprinter' ? ex.sprinterUidLabel : ex.staffUidLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={staffUserId}
                      onChange={(e) => setStaffUserId(e.target.value)}
                      placeholder={
                        staffRole === 'sprinter' ? ex.sprinterUidPh : ex.staffUidPh
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm font-mono text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {staffRole === 'sprinter' ? ex.sprinterPassLabel : ex.staffPassLabel}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder={ex.min4CharsPh}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm font-mono text-[#1E293B]"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingStaff}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {savingStaff && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {staffRole === 'sprinter' ? ex.saveSprinterBtn : ex.saveStaffBtn}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {loadingStaff && staffAccounts.length === 0 ? (
                <p className="text-xs text-[#475569] py-2">{ex.loadingStaff}</p>
              ) : staffAccounts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F8FAFC] p-4 text-xs text-[#475569]">
                  {ex.emptyStaffText}
                </div>
              ) : (
                staffAccounts
                  .filter((acc) =>
                    staffFilter === 'all'
                      ? true
                      : staffFilter === 'sprinter'
                        ? acc.role === 'sprinter'
                        : acc.role !== 'sprinter'
                  )
                  .map((acc) => {
                    const targetBranch =
                      branches.find((b) => b.id === acc.storeId)?.name || store.name;
                    const isSprinter = acc.role === 'sprinter';
                    return (
                      <div
                        key={acc.id}
                        className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          acc.isActive
                            ? 'border-sky-100 bg-[#F8FAFC]'
                            : 'border-slate-200 bg-slate-100/80 opacity-85'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display font-bold text-sm text-[#1E293B]">
                              {acc.name}
                            </p>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                                isSprinter
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : 'bg-sky-50 border-sky-200 text-sky-700'
                              }`}
                            >
                              {isSprinter ? ex.roleSprinter : ex.roleKasir}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                acc.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {acc.isActive ? ex.statusActive : ex.statusInactive}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            {ex.userIdPrefix} <span className="font-mono font-bold">{acc.userId}</span> ·{' '}
                            {targetBranch}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={togglingStaffId === acc.id}
                            onClick={() => handleToggleStaffAccountActive(acc)}
                            className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                              acc.isActive
                                ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {acc.isActive ? ex.deactivateBtn : ex.activateBtn}
                          </button>
                          <button
                            type="button"
                            disabled={deletingStaffId === acc.id}
                            onClick={() => handleDeleteStaffAccount(acc)}
                            className="min-h-[36px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {ex.deleteBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </OwnerAccordionCard>
        </>
      )}

      {/* 4. PENGATURAN METODE PEMBAYARAN TOKO & 5. PASSWORD KASIR */}
      {paymentSettingsSlot}
      {passwordSettingsSlot}

      {/* 6. LAPORAN PENJUALAN BRAND (SELL-OUT) - COLLAPSIBLE */}
      <OwnerAccordionCard
        isOpen={openSections.brandSales}
        onToggle={() => toggleSection('brandSales')}
        icon={<ShoppingBag className="w-5 h-5" />}
        iconContainerClassName="bg-[#E0F2FE] border border-sky-200 text-[#0284C7]"
        title={copy.sec1Title}
        badge={
          <span className="px-2.5 py-0.5 rounded-full bg-[#F0F9FF] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
            {activePeriodShortLabel}
          </span>
        }
        summary={
          report
            ? ex.salesSummaryText(
                report.brandSalesSummary.totalTransactions,
                report.brandSalesSummary.totalUnitsSold,
                formatRupiah(report.brandSalesSummary.totalRevenue)
              )
            : loading
              ? ex.salesSummaryLoading
              : copy.sec1SubtitleSuffix
        }
      >
        {renderPeriodFilterBar()}

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading && !report && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-slate-100 border border-sky-100 animate-pulse" />
            ))}
          </div>
        )}

        {report && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#475569]">{copy.sec1SubtitleSuffix}</p>
              <label className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={brandQuery}
                  onChange={(e) => setBrandQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-full bg-white/95 border border-sky-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8] shadow-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-5">
              <div className="bg-white/95 rounded-3xl border border-emerald-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiUnitsTitle}</span>
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.brandSalesSummary.totalUnitsSold}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiUnitsDesc}</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiRevenueTitle}</span>
                  <ShoppingBag className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0369A1] tabular-nums break-words">
                  {formatRupiah(report.brandSalesSummary.totalRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiRevenueDesc}</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiTxTitle}</span>
                  <Receipt className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.brandSalesSummary.totalTransactions}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiTxRegular}</p>
              </div>

              <div className="bg-[#FFFDF5] rounded-3xl border border-[#FDE68A] p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiTopBrandTitle}</span>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
                <p className="font-display text-xl sm:text-2xl font-bold text-[#1E293B] leading-snug break-words">
                  {report.brandSalesSummary.topBrandName}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {report.brandSalesSummary.topBrandUnits > 0
                    ? copy.kpiTopBrandUnits(report.brandSalesSummary.topBrandUnits)
                    : copy.kpiTopBrandEmpty}
                </p>
              </div>
            </div>

            <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              {filteredBrandRows.length === 0 ? (
                <div className="p-8 sm:p-10 text-center space-y-2">
                  <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="font-display font-bold text-[#1E293B]">
                    {brandQuery.trim()
                      ? copy.emptySearchTitle
                      : copy.emptyPeriodTitle(activePeriodLabel.toLowerCase())}
                  </p>
                  <p className="text-sm text-[#475569] max-w-md mx-auto">
                    {brandQuery.trim() ? copy.emptySearchDesc : copy.emptyPeriodDesc}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-semibold text-[#1E293B]">
                        <th className="py-3 px-4">{copy.colBrand}</th>
                        <th className="py-3 px-4">{copy.colProductsSold}</th>
                        <th className="py-3 px-4 text-right">{copy.colTx}</th>
                        <th className="py-3 px-4 text-right">{copy.colUnitsSellOut}</th>
                        <th className="py-3 px-4 text-right">{copy.colShare}</th>
                        <th className="py-3 px-4 text-right">{copy.colTotalRevenue}</th>
                        <th className="py-3 px-4 text-right">{copy.colDetails}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-100">
                      {filteredBrandRows.map((row) => {
                        const brandKey = row.brand.toLowerCase();
                        const isExpanded = expandedBrandKey === brandKey;
                        const topSkuSummary =
                          row.products.length > 0
                            ? row.products
                                .slice(0, 2)
                                .map((p) => `${p.productName} (${p.unitsSold})`)
                                .join(', ') +
                              (row.products.length > 2 ? `, +${row.products.length - 2} SKU` : '')
                            : '-';

                        return (
                          <React.Fragment key={brandKey}>
                            <tr className="hover:bg-[#F8FAFC] transition-colors">
                              <td className="py-3 px-4 font-semibold text-[#1E293B]">
                                {row.brand}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#475569] max-w-sm leading-relaxed break-words">
                                {topSkuSummary}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                                {row.transactionCount}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                                {row.unitsSold}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                                {row.sharePct}%
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0369A1]">
                                {formatRupiah(row.totalRevenue)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedBrandKey(isExpanded ? null : brandKey)
                                  }
                                  className="min-h-[36px] px-3 py-1 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-xs font-semibold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 btn-pastel-spring"
                                >
                                  <span>{isExpanded ? copy.closeBtn : copy.detailSkuBtn}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-[#F0F9FF]/60">
                                <td colSpan={7} className="px-4 py-3 border-t border-sky-100">
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold text-[#1E293B]">
                                      {copy.skuHeading(row.brand, row.products.length)}
                                    </p>
                                    <div className="overflow-x-auto bg-white rounded-2xl border border-sky-200">
                                      <table className="w-full min-w-[480px] text-left border-collapse text-xs">
                                        <thead>
                                          <tr className="bg-[#F0F9FF] border-b border-sky-200 text-[#475569] font-semibold">
                                            <th className="py-2 px-3">{copy.colProductName}</th>
                                            <th className="py-2 px-3">{copy.colCategory}</th>
                                            <th className="py-2 px-3 text-right">{copy.colUnitsSold}</th>
                                            <th className="py-2 px-3 text-right">{copy.colTotalRevenue}</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-sky-100">
                                          {row.products.map((sku) => (
                                            <tr key={`${sku.productId}-${sku.productName}`}>
                                              <td className="py-2 px-3 font-medium text-[#1E293B]">
                                                {sku.productName}
                                              </td>
                                              <td className="py-2 px-3 text-[#475569]">
                                                {sku.categorySlug
                                                  ? getCategoryName(
                                                      sku.categorySlug,
                                                      resolveCategoryName(
                                                        sku.categorySlug,
                                                        storeCategories
                                                      ) || sku.categorySlug
                                                    )
                                                  : '-'}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-emerald-700">
                                                {sku.unitsSold}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-[#1E293B]">
                                                {formatRupiah(sku.totalRevenue)}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </OwnerAccordionCard>

      {/* 7. AKTIVITAS KONSUMEN - COLLAPSIBLE */}
      <OwnerAccordionCard
        isOpen={openSections.consumerActivity}
        onToggle={() => toggleSection('consumerActivity')}
        icon={<Users className="w-5 h-5" />}
        iconContainerClassName="bg-[#E0F2FE] border border-sky-200 text-[#0284C7]"
        title={copy.sec2Title}
        badge={
          <span className="px-2.5 py-0.5 rounded-full bg-[#F0F9FF] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
            {activePeriodShortLabel}
          </span>
        }
        summary={
          report
            ? ex.activitySummaryText(
                report.consumerActivity.totalAppSessions,
                report.consumerActivity.totalSearches,
                report.consumerActivity.totalProductViews
              )
            : loading
              ? ex.activitySummaryLoading
              : ex.activitySummaryDesc
        }
      >
        {renderPeriodFilterBar()}

        {loading && !report && (
          <div className="h-24 rounded-2xl bg-slate-100 border border-sky-100 animate-pulse" />
        )}

        {report && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 2xl:gap-5">
              <div className="bg-[#F8FAFC] rounded-2xl border border-sky-200 p-4">
                <div className="flex items-center justify-between text-[#475569] mb-1.5">
                  <span className="text-xs font-semibold">{copy.kpiSessionsTitle}</span>
                  <Users className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalAppSessions}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiSessionsDesc}</p>
              </div>

              <div className="bg-[#ECFDF5]/60 rounded-2xl border border-emerald-200 p-4">
                <div className="flex items-center justify-between text-[#475569] mb-1.5">
                  <span className="text-xs font-semibold">{copy.kpiSearchesTitle}</span>
                  <Search className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalSearches}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiSearchesDesc}</p>
              </div>

              <div className="bg-[#F8FAFC] rounded-2xl border border-sky-200 p-4">
                <div className="flex items-center justify-between text-[#475569] mb-1.5">
                  <span className="text-xs font-semibold">{copy.kpiViewsTitle}</span>
                  <Eye className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalProductViews}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiViewsDesc}</p>
              </div>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl border border-sky-200 p-4">
              <h4 className="font-display font-bold text-[#1E293B] mb-2.5 flex items-center gap-2 text-sm">
                <Search className="w-4 h-4 text-amber-600" />
                {copy.zeroSearchTitle}
              </h4>
              {report.consumerActivity.zeroResultSearches.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-500 py-1">{copy.zeroSearchEmpty}</p>
              ) : (
                <ul className="divide-y divide-sky-100">
                  {report.consumerActivity.zeroResultSearches.map((item, idx) => (
                    <li
                      key={idx}
                      className="py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <span className="font-medium text-[#1E293B] break-words">
                        &ldquo;{item.queryText}&rdquo;
                      </span>
                      <span className="font-mono text-xs text-amber-800 font-semibold tabular-nums shrink-0">
                        {copy.searchedCount(item.searchCount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </OwnerAccordionCard>

      {/* 8. KEPUASAN KONSUMEN - COLLAPSIBLE */}
      <OwnerAccordionCard
        isOpen={openSections.satisfaction}
        onToggle={() => toggleSection('satisfaction')}
        icon={<Star className="w-5 h-5" />}
        iconContainerClassName="bg-[#FEF3C7] border border-amber-200 text-amber-700"
        title={copy.sec3Title}
        badge={
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
            {activePeriodShortLabel}
          </span>
        }
        summary={
          report
            ? ex.satisfactionSummaryText(
                report.satisfaction.totalRatings,
                report.satisfaction.averageRating.toFixed(2)
              )
            : loading
              ? ex.satisfactionSummaryLoading
              : ex.satisfactionSummaryDesc
        }
      >
        {renderPeriodFilterBar()}

        {loading && !report && (
          <div className="h-24 rounded-2xl bg-slate-100 border border-sky-100 animate-pulse" />
        )}

        {report && (
          <div className="bg-[#F8FAFC] rounded-2xl border border-sky-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-6 border-b lg:border-b-0 lg:border-r border-sky-100 pb-5 lg:pb-0 lg:pr-6">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{copy.totalRatingsLabel}</p>
                  <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums mt-1">
                    {report.satisfaction.totalRatings}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">{copy.avgRatingLabel}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
                    <span className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                      {report.satisfaction.averageRating.toFixed(2)}
                    </span>
                    <span className="text-sm text-slate-500 font-mono">/ 3.00</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                {[
                  {
                    stars: 3,
                    label: copy.star3Label,
                    count: report.satisfaction.star3Count,
                    pct: report.satisfaction.star3Pct,
                    barColor: 'bg-emerald-500',
                  },
                  {
                    stars: 2,
                    label: copy.star2Label,
                    count: report.satisfaction.star2Count,
                    pct: report.satisfaction.star2Pct,
                    barColor: 'bg-sky-500',
                  },
                  {
                    stars: 1,
                    label: copy.star1Label,
                    count: report.satisfaction.star1Count,
                    pct: report.satisfaction.star1Pct,
                    barColor: 'bg-amber-400',
                  },
                ].map((row) => (
                  <div key={row.stars} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#1E293B]">{row.label}</span>
                      <span className="font-mono text-[#1E293B] font-semibold tabular-nums">
                        {row.count} ({row.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${row.barColor} rounded-full transition-all`}
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
          </div>
        )}
      </OwnerAccordionCard>

      {/* 9. LAPORAN AKTIVITAS PRODUK - COLLAPSIBLE */}
      <OwnerAccordionCard
        isOpen={openSections.productActivity}
        onToggle={() => toggleSection('productActivity')}
        icon={<Eye className="w-5 h-5" />}
        iconContainerClassName="bg-[#E0F2FE] border border-sky-200 text-[#0284C7]"
        title={copy.sec4Title}
        badge={
          report ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#F0F9FF] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
              {ex.productBadgeCount(report.productReport.length)}
            </span>
          ) : undefined
        }
        summary={
          report && report.productReport[0]
            ? ex.productMostViewed(report.productReport[0].name, report.productReport[0].viewCount)
            : loading
              ? ex.productSummaryLoading
              : ex.productSummaryDesc
        }
      >
        {loading && !report && (
          <div className="h-24 rounded-2xl bg-slate-100 border border-sky-100 animate-pulse" />
        )}

        {report && (
          <div className="space-y-4">
            <div className="bg-[#F0F9FF] border border-sky-200 rounded-2xl p-4 flex items-start gap-2.5 text-xs sm:text-sm text-[#1E293B]">
              <Info className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
              <p>
                <strong>{copy.importantNoteLabel}</strong> {copy.importantNoteBody1}
                <strong>{copy.importantNoteRef}</strong>
                {copy.importantNoteBody2}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-sky-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-semibold text-[#1E293B]">
                      <th className="py-3 px-4">{copy.colProduct}</th>
                      <th className="py-3 px-4">{copy.colCategory}</th>
                      <th className="py-3 px-4 text-right">{copy.colStorePrice}</th>
                      <th className="py-3 px-4 text-right">{copy.colStock}</th>
                      <th className="py-3 px-4 text-right">{copy.colViews}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {report.productReport.slice(0, 20).map((row) => (
                      <tr key={row.productId} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#1E293B]">{row.name}</p>
                          <p className="text-xs text-slate-500">{row.brand}</p>
                        </td>
                        <td className="py-3 px-4 text-[#475569]">
                          {getCategoryName(
                            row.categorySlug,
                            resolveCategoryName(row.categorySlug, storeCategories) || row.categorySlug
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-[#1E293B]">
                          {formatRupiah(row.storePrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                          {row.stockQty}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                          {row.viewCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </OwnerAccordionCard>
    </div>
  );
};
