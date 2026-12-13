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
  PackageCheck,
  Plus,
  Power,
  Receipt,
  RefreshCw,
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
import { STORE_SYNC_WINDOW_EVENT, type StoreSyncEvent } from '../utils/storeSync';
import { useI18n } from '../i18n/I18nContext';
import { OwnerAccordionCard } from './OwnerAccordionCard';
import type { AppLanguage } from '../i18n/types';
import type {
  BillingGroupSummary,
  BusinessCategoryRecord,
  DashboardReport,
  ReportDateFilter,
  ServiceFeeConfig,
  StaffAccountRole,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';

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
  const { language, tr, getCategoryName } = useI18n();
  const copy = OWNER_COPY[language] || OWNER_COPY.id;
  const [openSections, setOpenSections] = useState({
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

  // Real-time listeners for orders across main + all branches, service fee config, and billing settlement
  useEffect(() => {
    const ownedSet = new Set(ownedStoreIds);
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail) return;
      if (detail.storeId === storeId && (detail.topic === 'orders' || detail.topic === 'ratings' || detail.topic === 'products')) {
        setSyncNonce((n) => n + 1);
      }
      if (ownedSet.has(detail.storeId) && detail.topic === 'orders') {
        setBillingSyncNonce((n) => n + 1);
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onSync);

    let unsubOrders: () => void = () => {};
    let unsubProducts: () => void = () => {};
    let unsubCategories: () => void = () => {};
    let unsubReviews: () => void = () => {};
    let unsubActivity: () => void = () => {};
    let unsubMultiOrders: (() => void) | null = null;
    let unsubSettlement: (() => void) | null = null;
    const unsubFee = dataRepository.subscribeServiceFeeConfig((cfg) => {
      setFeeConfig(cfg);
      setBillingSyncNonce((n) => n + 1);
    });

    if (isFirebaseConfigured) {
      const bump = () => setSyncNonce((n) => n + 1);
      const bumpBilling = () => setBillingSyncNonce((n) => n + 1);
      unsubOrders = subscribeStoreOrdersInFirestore(storeId, bump);
      unsubProducts = subscribeStoreProductsInFirestore(storeId, bump);
      unsubCategories = subscribeStoreCategoriesInFirestore(storeId, (cats) => {
        setStoreCategories(cats);
      });
      unsubReviews = subscribeStoreReviewsInFirestore(storeId, bump);
      unsubActivity = subscribeStoreActivityInFirestore(storeId, bump);
      unsubMultiOrders = subscribeMultipleStoreOrdersInFirestore(ownedStoreIds, bumpBilling);
      unsubSettlement = subscribeBillingSettlementInFirestore(rootStoreId, bumpBilling);
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
      unsubOrders();
      unsubProducts();
      unsubCategories();
      unsubReviews();
      unsubActivity();
      unsubMultiOrders?.();
      unsubSettlement?.();
      unsubFee?.();
    };
  }, [storeId, rootStoreId, ownedStoreIds]);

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
      setBranchMsg({ type: 'err', text: 'GPS tidak tersedia pada perangkat ini.' });
      return;
    }
    setLocatingBranchGps(true);
    setBranchMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBranchLat(pos.coords.latitude.toFixed(6));
        setBranchLng(pos.coords.longitude.toFixed(6));
        setLocatingBranchGps(false);
      },
      () => {
        setBranchMsg({
          type: 'err',
          text: 'Gagal mengambil lokasi GPS. Silakan isi koordinat manual.',
        });
        setLocatingBranchGps(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !staffToken) return;
    setBranchMsg(null);
    const lat = Number(branchLat.replace(',', '.'));
    const lng = Number(branchLng.replace(',', '.'));
    if (!branchLabel.trim() || !branchAddress.trim() || !branchCity.trim()) {
      setBranchMsg({ type: 'err', text: 'Nama cabang, alamat, dan kota wajib diisi.' });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setBranchMsg({ type: 'err', text: 'Koordinat lokasi cabang (Latitude & Longitude) wajib diisi valid.' });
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
      setBranchMsg({ type: 'ok', text: `Cabang "${newBranch.name}" berhasil ditambahkan.` });
    } catch (err: any) {
      setBranchMsg({ type: 'err', text: err?.message || 'Gagal menambah cabang toko.' });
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
        text: 'Nama (min 2 karakter), User ID (min 2 karakter), dan Password (min 4 karakter) wajib diisi.',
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
      const roleLabel = created.role === 'sprinter' ? 'Sprinter' : 'Pegawai / Kasir';
      setStaffMsg({
        type: 'ok',
        text: `Akun ${roleLabel} "${created.name}" (${created.userId}) berhasil dibuat.`,
      });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message || 'Gagal membuat akun pegawai / Sprinter.' });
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
        text: `Akun "${acc.name}" ${nextActive ? 'diaktifkan kembali' : 'dinonaktifkan'}.`,
      });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message || 'Gagal mengubah status akun.' });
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
      setStaffMsg({ type: 'ok', text: `Akun "${acc.name}" dihapus.` });
    } catch (err: any) {
      setStaffMsg({ type: 'err', text: err?.message || 'Gagal menghapus akun pegawai.' });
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
        text: 'Konfirmasi pelunasan dikirim ke Pengembang untuk verifikasi.',
      });
      setBillingSyncNonce((n) => n + 1);
    } catch (err: any) {
      setBillingNotice({
        type: 'err',
        text: err?.message || 'Gagal mengirim konfirmasi pelunasan.',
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
        Menunggu Verifikasi
      </span>
    ) : billingRecap.dueStatus === 'overdue' ? (
      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-800">
        Lewat {billingRecap.maxLateDays} Hari
      </span>
    ) : billingRecap.totalTransactions === 0 ? (
      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800">
        Lunas
      </span>
    ) : (
      <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
        Sisa {billingRecap.daysRemaining} Hari
      </span>
    )
  ) : (
    <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
      {Math.max(1, branches.length)} Lokasi
    </span>
  );

  return (
    <div className="space-y-3.5 pb-12">
      {/* 1. BIAYA APLIKASI / TRANSAKSI (COLLAPSIBLE, DEFAULT CLOSED) */}
      <OwnerAccordionCard
        isOpen={openSections.billing}
        onToggle={() => toggleSection('billing')}
        icon={<Wallet className="w-5 h-5" />}
        iconContainerClassName="bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7] border border-sky-200 text-[#0369A1]"
        title="Biaya Aplikasi / Transaksi"
        badge={billingStatusBadge}
        summary={
          billingRecap
            ? `${billingRecap.totalTransactions} Transaksi · Tagihan ${formatRupiah(billingRecap.totalServiceFee)} · ${billingRecap.branches.length} Lokasi`
            : loadingBilling
              ? 'Memuat rekap tagihan biaya aplikasi...'
              : `${formatRupiah(feeConfig.totalFee)}/transaksi (Utama + Cabang)`
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#475569]">
            Rekap transaksi masuk (Cash, Bank & E-Wallet) sebesar{' '}
            <strong>{formatRupiah(feeConfig.totalFee)}/transaksi</strong> (Pengembang{' '}
            {formatRupiah(feeConfig.developerShare)} + Keuntungan Toko{' '}
            {formatRupiah(feeConfig.storeShare)}).
          </p>

          <button
            type="button"
            disabled={loadingBilling}
            onClick={() => void loadOwnerBillingRecap()}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingBilling ? 'animate-spin' : ''}`} />
            <span>Segarkan Tagihan</span>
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
                    ? `Peringatan: Melewati Batas ${billingRecap.maxLateDays} Hari (${billingRecap.daysElapsed} hari berjalan)`
                    : billingRecap.dueStatus === 'warning'
                      ? `Mendekati Batas ${billingRecap.maxLateDays} Hari (Sisa ${billingRecap.daysRemaining} hari lagi)`
                      : billingRecap.totalTransactions === 0
                        ? 'Tidak ada tagihan biaya aplikasi berjalan'
                        : `Batas Maksimal Pelunasan ${billingRecap.maxLateDays} Hari (${billingRecap.daysElapsed} / ${billingRecap.maxLateDays} hari · Sisa ${billingRecap.daysRemaining} hari)`}
                </span>
              </div>

              {billingRecap.oldestUnpaidAt && (
                <span className="text-xs font-mono font-semibold opacity-80">
                  Periode:{' '}
                  {new Date(billingRecap.oldestUnpaidAt).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {billingRecap.latestUnpaidAt &&
                  billingRecap.latestUnpaidAt !== billingRecap.oldestUnpaidAt
                    ? ` – ${new Date(billingRecap.latestUnpaidAt).toLocaleDateString('id-ID', {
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
                  <span>Total Transaksi Order</span>
                  <Receipt className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {billingRecap.totalTransactions}
                </p>
                <p className="text-[11px] text-[#475569]">
                  Cash: <strong>{billingRecap.cashCount}</strong> · Bank:{' '}
                  <strong>{billingRecap.bankCount}</strong> · E-Wallet:{' '}
                  <strong>{billingRecap.ewalletCount}</strong>
                </p>
              </div>

              <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0369A1]">
                  <span>Total Biaya Aplikasi</span>
                  <CreditCard className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#0369A1] tabular-nums">
                  {formatRupiah(billingRecap.totalServiceFee)}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {formatRupiah(feeConfig.totalFee)} × {billingRecap.totalTransactions} transaksi
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFFDF5] border border-amber-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#92400E]">
                  <span>Bagian Pengembang</span>
                  <Banknote className="w-4 h-4 text-amber-600" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#92400E] tabular-nums">
                  {formatRupiah(billingRecap.totalDeveloperShare)}
                </p>
                <p className="text-[11px] text-[#78350F]">
                  {formatRupiah(feeConfig.developerShare)} / transaksi
                </p>
              </div>

              <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                  <span>Keuntungan / Insentif Toko</span>
                  <Award className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-emerald-800 tabular-nums">
                  {formatRupiah(billingRecap.totalStoreShare)}
                </p>
                <p className="text-[11px] text-emerald-700">
                  {formatRupiah(feeConfig.storeShare)} / transaksi
                </p>
              </div>
            </div>

            {/* Rincian Per Lokasi (Toko Utama + Seluruh Cabang) */}
            {billingRecap.branches.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-sky-200">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                      <th className="py-2.5 px-3.5">Lokasi Toko / Cabang</th>
                      <th className="py-2.5 px-3 text-right">Cash</th>
                      <th className="py-2.5 px-3 text-right">Bank</th>
                      <th className="py-2.5 px-3 text-right">E-Wallet</th>
                      <th className="py-2.5 px-3 text-right">Total Tx</th>
                      <th className="py-2.5 px-3.5 text-right">Biaya Aplikasi</th>
                      <th className="py-2.5 px-3.5 text-right">Bagian Pengembang</th>
                      <th className="py-2.5 px-3.5 text-right">Bagian Toko</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {billingRecap.branches.map((br) => (
                      <tr key={br.storeId} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3.5 font-semibold text-[#1E293B]">
                          <span>{br.storeName}</span>
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {br.isBranch ? 'Cabang' : 'Utama'}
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
                    Menunggu Verifikasi Pelunasan oleh Pengembang
                  </span>
                  <p className="text-xs text-[#475569]">
                    Dikonfirmasi pada{' '}
                    {billingRecap.settlement?.confirmedAt
                      ? new Date(billingRecap.settlement.confirmedAt).toLocaleString('id-ID')
                      : '-'}
                    {billingRecap.settlement?.ownerNote
                      ? ` · Catatan: "${billingRecap.settlement.ownerNote}"`
                      : ''}
                  </p>
                </div>
              ) : billingRecap.totalTransactions === 0 ? (
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Lunas · Belum Ada Tagihan Baru
                  </span>
                  {billingRecap.settlement?.verifiedAt && (
                    <p className="text-xs text-[#475569]">
                      Terakhir diverifikasi Pengembang pada{' '}
                      {new Date(billingRecap.settlement.verifiedAt).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex-1 space-y-1">
                    <p className="text-xs font-bold text-[#1E293B]">
                      Pelunasan Bagian Pengembang ({formatRupiah(billingRecap.totalDeveloperShare)})
                    </p>
                    <input
                      type="text"
                      value={settlementNoteInput}
                      onChange={(e) => setSettlementNoteInput(e.target.value)}
                      placeholder="Catatan transfer / referensi pelunasan (opsional)..."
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
                    <span>Konfirmasi Pelunasan</span>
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
            title="Cabang Toko"
            badge={
              <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[11px] font-bold text-[#0369A1]">
                {branches.length || 1} Lokasi
              </span>
            }
            summary={`Aktif sekarang: ${store.name}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569]">
                Buka cabang baru & pindah kelola stok per cabang
              </p>
              <button
                type="button"
                onClick={() => setShowBranchForm((v) => !v)}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <Plus className="w-4 h-4" />
                <span>{showBranchForm ? 'Tutup Form' : 'Tambah Cabang'}</span>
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
                      Nama / Label Cabang
                    </label>
                    <input
                      type="text"
                      required
                      value={branchLabel}
                      onChange={(e) => setBranchLabel(e.target.value)}
                      placeholder="Contoh: Cabang Sudirman"
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Kategori Usaha
                    </label>
                    <select
                      value={branchCategory}
                      onChange={(e) => setBranchCategory(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">Provinsi</label>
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
                      Kota / Kabupaten
                    </label>
                    <input
                      type="text"
                      required
                      value={branchCity}
                      onChange={(e) => setBranchCity(e.target.value)}
                      placeholder="Contoh: Jakarta Selatan"
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Alamat Cabang
                  </label>
                  <input
                    type="text"
                    required
                    value={branchAddress}
                    onChange={(e) => setBranchAddress(e.target.value)}
                    placeholder="Jl. Raya..."
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E293B]">Lokasi GPS Cabang</span>
                    <button
                      type="button"
                      disabled={locatingBranchGps}
                      onClick={handleCaptureBranchGps}
                      className="min-h-[36px] px-3 py-1 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {locatingBranchGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" />
                      )}
                      Ambil Lokasi Saat Ini (GPS)
                    </button>
                  </div>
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
                    Simpan Cabang Baru
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {loadingBranches && branches.length === 0 ? (
                <p className="text-xs text-[#475569] py-2">Memuat daftar cabang...</p>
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
                            {branch.isBranch ? 'Cabang' : 'Pusat'}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5">
                          {[branch.city, branch.province, branch.businessCategory]
                            .filter(Boolean)
                            .join(' · ') || 'Lokasi toko'}
                        </p>
                      </div>
                      {onSwitchStore && !isCurrent ? (
                        <button
                          type="button"
                          onClick={() => onSwitchStore(branch)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white border border-sky-200 hover:bg-[#F0F9FF] text-xs font-bold text-[#0369A1] cursor-pointer"
                        >
                          Kelola Cabang Ini
                        </button>
                      ) : (
                        <span className="text-xs font-extrabold text-emerald-700 px-2.5">
                          Sedang Dibuka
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
            title="Akun Sprinter & Pegawai"
            badge={
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                {staffAccounts.length} Akun
              </span>
            }
            summary={`${sprinterCount} Sprinter · ${kasirCount} Kasir / Pegawai`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569]">
                Jumlah akun Sprinter dan Kasir tidak dibatasi dalam 1 toko. Sprinter bertugas menyiapkan barang ke kasir.
              </p>
              <button
                type="button"
                onClick={() => setShowStaffForm((v) => !v)}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <UserPlus className="w-4 h-4" />
                <span>{showStaffForm ? 'Tutup Form' : 'Tambah Akun'}</span>
              </button>
            </div>

            {staffAccounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'all', label: `Semua (${staffAccounts.length})` },
                  {
                    id: 'sprinter',
                    label: `Sprinter (${staffAccounts.filter((a) => a.role === 'sprinter').length})`,
                  },
                  {
                    id: 'staff',
                    label: `Kasir / Pegawai (${staffAccounts.filter((a) => a.role !== 'sprinter').length})`,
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
                    Pilih Peran Akun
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
                      <span className="block text-xs font-extrabold">Sprinter (Penyiap Barang)</span>
                      <span
                        className={`block text-[11px] ${
                          staffRole === 'sprinter' ? 'text-emerald-100' : 'text-[#64748B]'
                        }`}
                      >
                        Hanya akses Orderan Masuk & checklist kategori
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
                      <span className="block text-xs font-extrabold">Kasir / Pegawai Toko</span>
                      <span
                        className={`block text-[11px] ${
                          staffRole === 'staff' ? 'text-sky-100' : 'text-[#64748B]'
                        }`}
                      >
                        Akses portal kasir, katalog, stok & cetak struk
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {staffRole === 'sprinter' ? 'Nama Sprinter' : 'Nama Pegawai / Kasir'}
                    </label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder={
                        staffRole === 'sprinter' ? 'Contoh: Andi Sprinter' : 'Contoh: Budi Kasir'
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Tugas di Cabang / Toko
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
                      User ID Login {staffRole === 'sprinter' ? 'Sprinter' : 'Pegawai'}
                    </label>
                    <input
                      type="text"
                      required
                      value={staffUserId}
                      onChange={(e) => setStaffUserId(e.target.value)}
                      placeholder={
                        staffRole === 'sprinter' ? 'Contoh: sprinter_andi' : 'Contoh: kasir_budi'
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 bg-white text-sm font-mono text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Password Login {staffRole === 'sprinter' ? 'Sprinter' : 'Pegawai'}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Minimal 4 karakter"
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
                    {staffRole === 'sprinter' ? 'Simpan Akun Sprinter' : 'Simpan Akun Pegawai'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {loadingStaff && staffAccounts.length === 0 ? (
                <p className="text-xs text-[#475569] py-2">Memuat daftar akun...</p>
              ) : staffAccounts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F8FAFC] p-4 text-xs text-[#475569]">
                  Belum ada akun Sprinter atau pegawai tambahan. Klik <strong>Tambah Akun</strong> di atas
                  untuk membuat akun Sprinter sebanyak yang dibutuhkan.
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
                              {isSprinter ? 'Sprinter' : 'Kasir / Pegawai'}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                acc.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {acc.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            User ID: <span className="font-mono font-bold">{acc.userId}</span> ·{' '}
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
                            {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingStaffId === acc.id}
                            onClick={() => handleDeleteStaffAccount(acc)}
                            className="min-h-[36px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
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
            ? `${report.brandSalesSummary.totalTransactions} Tx · ${report.brandSalesSummary.totalUnitsSold} Unit · ${formatRupiah(report.brandSalesSummary.totalRevenue)}`
            : loading
              ? 'Memuat laporan penjualan...'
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
            ? `${report.consumerActivity.totalAppSessions} Sesi · ${report.consumerActivity.totalSearches} Pencarian · ${report.consumerActivity.totalProductViews} Dilihat`
            : loading
              ? 'Memuat aktivitas konsumen...'
              : 'Pantau sesi, pencarian & klik produk'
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
            ? `${report.satisfaction.totalRatings} Penilaian · Rata-rata ${report.satisfaction.averageRating.toFixed(2)} / 3.00`
            : loading
              ? 'Memuat kepuasan konsumen...'
              : 'Lihat rating pengalaman belanja konsumen'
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
              {report.productReport.length} Produk
            </span>
          ) : undefined
        }
        summary={
          report && report.productReport[0]
            ? `Paling banyak dilihat: ${report.productReport[0].name} (${report.productReport[0].viewCount}x)`
            : loading
              ? 'Memuat aktivitas produk...'
              : 'Interaksi dan jumlah produk dilihat konsumen'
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
