import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  GitCompare,
  Info,
  PackageCheck,
  Receipt,
  Search,
  ShoppingBag,
  Star,
  Users,
} from 'lucide-react';
import { CATEGORY_MAP, formatRupiah } from '../constants/categories';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse } from '../services/apiClient';
import {
  isTrialStore,
  subscribeStoreActivityInFirestore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
  subscribeStoreReviewsInFirestore,
} from '../services/firestoreSync';
import { getDeviceDashboardReport } from '../storage/deviceStoreDb';
import { STORE_SYNC_WINDOW_EVENT, type StoreSyncEvent } from '../utils/storeSync';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import type { DashboardReport, ReportDateFilter } from '../types';

interface OwnerDashboardViewProps {
  storeId: number;
  staffToken?: string;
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
    kpiTxPriority: (n: number) => string;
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
    kpiComparesTitle: string;
    kpiComparesDesc: string;
    mostComparedTitle: string;
    mostComparedEmpty: string;
    comparedCount: (n: number) => string;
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
    colCompares: string;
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
      'Laporan penjualan (sell-out) produk tiap brand, aktivitas konsumen, dan kepuasan aplikasi.',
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
    kpiTxPriority: (n) => `${n} Orderan Prioritas`,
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
    kpiViewsDesc: 'Klik detail informasi',
    kpiComparesTitle: 'Jumlah Perbandingan AI',
    kpiComparesDesc: 'Analisis perbandingan dijalankan',
    mostComparedTitle: 'Produk Paling Sering Dibandingkan',
    mostComparedEmpty: 'Belum ada aktivitas perbandingan produk pada periode ini.',
    comparedCount: (n) => `${n}x dibandingkan`,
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
      'Data produk yang paling sering dilihat dan dibandingkan di bawah ini merupakan data interaksi penggunaan aplikasi. Untuk data penjualan aktual tiap merek, lihat bagian ',
    importantNoteRef: '1. Laporan Penjualan Brand (Sell-Out)',
    importantNoteBody2: ' di atas.',
    colProduct: 'Produk',
    colStorePrice: 'Harga Toko',
    colStock: 'Stok',
    colViews: 'Dilihat',
    colCompares: 'Dibandingkan',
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
    headerSubtitle: '各品牌商品销售（Sell-Out）报表、顾客互动数据及应用满意度统计。',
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
    kpiTxPriority: (n) => `${n} 笔优先订单`,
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
    kpiComparesTitle: 'AI 对比次数',
    kpiComparesDesc: '执行的对比分析次数',
    mostComparedTitle: '最常被对比的商品',
    mostComparedEmpty: '本时段暂无商品对比记录。',
    comparedCount: (n) => `被对比 ${n} 次`,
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
    importantNoteBody1: '下方最常被浏览和对比的商品数据仅代表应用内的互动统计。如需查看各品牌的实际销售业绩，请参阅上方第 ',
    importantNoteRef: '1. 品牌销售报表（Sell-Out）',
    importantNoteBody2: ' 部分。',
    colProduct: '商品',
    colStorePrice: '门店价格',
    colStock: '库存',
    colViews: '浏览',
    colCompares: '对比',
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
      'Product sell-out report by brand, consumer activity analytics, and app satisfaction.',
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
    kpiTxPriority: (n) => `${n} Priority Orders`,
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
    kpiComparesTitle: 'AI Comparisons',
    kpiComparesDesc: 'Comparison analyses run',
    mostComparedTitle: 'Most Compared Products',
    mostComparedEmpty: 'No product comparison activity in this period yet.',
    comparedCount: (n) => `Compared ${n}x`,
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
      'The most viewed and compared products below reflect in-app consumer interactions. For actual sales figures by brand, see section ',
    importantNoteRef: '1. Brand Sales Report (Sell-Out)',
    importantNoteBody2: ' above.',
    colProduct: 'Product',
    colStorePrice: 'Store Price',
    colStock: 'Stock',
    colViews: 'Views',
    colCompares: 'Compared',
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
      'Relatório de vendas (sell-out) por marca, atividade dos clientes e satisfação com a aplicação.',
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
    kpiTxPriority: (n) => `${n} Pedidos Prioritários`,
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
    kpiComparesTitle: 'Comparações IA',
    kpiComparesDesc: 'Análises comparativas efetuadas',
    mostComparedTitle: 'Produtos Mais Comparados',
    mostComparedEmpty: 'Ainda sem comparações de produtos neste período.',
    comparedCount: (n) => `Comparado ${n}x`,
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
      'Os dados dos produtos mais vistos e comparados abaixo refletem apenas interações na aplicação. Para dados reais de vendas por marca, consulte a secção ',
    importantNoteRef: '1. Relatório de Vendas por Marca (Sell-Out)',
    importantNoteBody2: ' acima.',
    colProduct: 'Produto',
    colStorePrice: 'Preço da Loja',
    colStock: 'Stock',
    colViews: 'Vistos',
    colCompares: 'Comparados',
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
      'Laporan jualan (sell-out) produk setiap jenama, aktiviti pelanggan, dan kepuasan aplikasi.',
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
    kpiTxPriority: (n) => `${n} Pesanan Keutamaan`,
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
    kpiComparesTitle: 'Bilangan Perbandingan AI',
    kpiComparesDesc: 'Analisis perbandingan dijalankan',
    mostComparedTitle: 'Produk Paling Kerap Dibandingkan',
    mostComparedEmpty: 'Belum ada aktiviti perbandingan produk pada tempoh ini.',
    comparedCount: (n) => `${n}x dibandingkan`,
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
      'Data produk yang paling kerap dilihat dan dibandingkan di bawah merupakan data interaksi penggunaan aplikasi. Untuk data jualan sebenar setiap jenama, lihat bahagian ',
    importantNoteRef: '1. Laporan Jualan Jenama (Sell-Out)',
    importantNoteBody2: ' di atas.',
    colProduct: 'Produk',
    colStorePrice: 'Harga Kedai',
    colStock: 'Stok',
    colViews: 'Dilihat',
    colCompares: 'Dibandingkan',
  },
};

export const OwnerDashboardView: React.FC<OwnerDashboardViewProps> = ({
  storeId,
  staffToken,
}) => {
  const { language, tr, getCategoryName } = useI18n();
  const copy = OWNER_COPY[language] || OWNER_COPY.id;
  const [filter, setFilter] = useState<ReportDateFilter>('today');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [brandQuery, setBrandQuery] = useState('');
  const [expandedBrandKey, setExpandedBrandKey] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.storeId !== storeId) return;
      if (detail.topic === 'orders' || detail.topic === 'ratings' || detail.topic === 'products') {
        setSyncNonce((n) => n + 1);
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onSync);

    let unsubOrders: () => void = () => {};
    let unsubProducts: () => void = () => {};
    let unsubReviews: () => void = () => {};
    let unsubActivity: () => void = () => {};
    if (isFirebaseConfigured && !isTrialStore({ id: storeId })) {
      const bump = () => setSyncNonce((n) => n + 1);
      unsubOrders = subscribeStoreOrdersInFirestore(storeId, bump);
      unsubProducts = subscribeStoreProductsInFirestore(storeId, bump);
      unsubReviews = subscribeStoreReviewsInFirestore(storeId, bump);
      unsubActivity = subscribeStoreActivityInFirestore(storeId, bump);
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
      unsubOrders();
      unsubProducts();
      unsubReviews();
      unsubActivity();
    };
  }, [storeId]);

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
              totalComparisons: Math.max(
                deviceReport.consumerActivity.totalComparisons,
                serverReport.consumerActivity.totalComparisons
              ),
              mostComparedProducts:
                serverReport.consumerActivity.mostComparedProducts.length >=
                deviceReport.consumerActivity.mostComparedProducts.length
                  ? serverReport.consumerActivity.mostComparedProducts
                  : deviceReport.consumerActivity.mostComparedProducts,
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

  return (
    <div className="space-y-8 pb-8">
      {/* Filter Header (Harian / Mingguan / Bulanan / Tanggal Pilihan) */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#1E293B]">
            {copy.headerTitle}
          </h2>
          <p className="text-sm text-[#475569]">
            {copy.headerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 btn-pastel-spring ${
                filter === item.key
                  ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-xs'
                  : 'bg-[#F0F9FF] border border-sky-200 text-[#475569] hover:bg-[#E0F2FE] hover:text-[#1E293B]'
              }`}
            >
              {item.label}
            </button>
          ))}

          {filter === 'custom' && (
            <label className="inline-flex items-center gap-2 bg-white border border-sky-200 rounded-full px-3.5 min-h-[44px]">
              <Calendar className="w-4 h-4 text-[#0284C7]" />
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="text-sm font-mono text-[#1E293B] bg-transparent focus:outline-none"
              />
            </label>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-3xl bg-white/95 border border-sky-200 animate-pulse" />
          ))}
        </div>
      )}

      {report && (
        <>
          {/* 1. LAPORAN PENJUALAN BRAND (SELL-OUT) */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {copy.sec1Title}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                  {activePeriodLabel} · {copy.sec1SubtitleSuffix}
                </p>
              </div>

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

            {/* 4-Column Brand Sell-Out KPI Strip */}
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
                <p className="text-xs text-slate-500 mt-1">
                  {report.brandSalesSummary.totalPriorityOrders > 0
                    ? copy.kpiTxPriority(report.brandSalesSummary.totalPriorityOrders)
                    : copy.kpiTxRegular}
                </p>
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

            {/* Brand Sell-Out Table */}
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
                                                      CATEGORY_MAP[
                                                        sku.categorySlug as keyof typeof CATEGORY_MAP
                                                      ]?.name || sku.categorySlug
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
          </section>

          {/* 2. AKTIVITAS KONSUMEN - KPI GRID */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
              {copy.sec2Title}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-5">
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiSessionsTitle}</span>
                  <Users className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalAppSessions}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiSessionsDesc}</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-emerald-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiSearchesTitle}</span>
                  <Search className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalSearches}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiSearchesDesc}</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiViewsTitle}</span>
                  <Eye className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalProductViews}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiViewsDesc}</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-amber-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">{copy.kpiComparesTitle}</span>
                  <GitCompare className="w-4 h-4 text-amber-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalComparisons}
                </p>
                <p className="text-xs text-slate-500 mt-1">{copy.kpiComparesDesc}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Most Compared Products */}
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <h4 className="font-display font-bold text-[#1E293B] mb-3 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0284C7]" />
                  {copy.mostComparedTitle}
                </h4>
                {report.consumerActivity.mostComparedProducts.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    {copy.mostComparedEmpty}
                  </p>
                ) : (
                  <ul className="divide-y divide-sky-100">
                    {report.consumerActivity.mostComparedProducts.map((item) => (
                      <li
                        key={item.productId}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E293B] break-words">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.brand}</p>
                        </div>
                        <span className="font-mono font-bold text-[#0369A1] tabular-nums shrink-0">
                          {copy.comparedCount(item.compareCount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Zero-Result Searches */}
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <h4 className="font-display font-bold text-[#1E293B] mb-3 flex items-center gap-2">
                  <Search className="w-4 h-4 text-amber-600" />
                  {copy.zeroSearchTitle}
                </h4>
                {report.consumerActivity.zeroResultSearches.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    {copy.zeroSearchEmpty}
                  </p>
                ) : (
                  <ul className="divide-y divide-sky-100">
                    {report.consumerActivity.zeroResultSearches.map((item, idx) => (
                      <li
                        key={idx}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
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
          </section>

          {/* 3. KEPUASAN KONSUMEN */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
              {copy.sec3Title}
            </h3>

            <div className="bg-white/95 rounded-3xl border border-sky-200 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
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
          </section>

          {/* 4. LAPORAN PRODUK */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.sec4Title}
              </h3>
            </div>

            <div className="bg-[#F0F9FF] border border-sky-200 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-[#1E293B]">
              <Info className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
              <p>
                <strong>{copy.importantNoteLabel}</strong> {copy.importantNoteBody1}
                <strong>{copy.importantNoteRef}</strong>
                {copy.importantNoteBody2}
              </p>
            </div>

            <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-semibold text-[#1E293B]">
                      <th className="py-3 px-4">{copy.colProduct}</th>
                      <th className="py-3 px-4">{copy.colCategory}</th>
                      <th className="py-3 px-4 text-right">{copy.colStorePrice}</th>
                      <th className="py-3 px-4 text-right">{copy.colStock}</th>
                      <th className="py-3 px-4 text-right">{copy.colViews}</th>
                      <th className="py-3 px-4 text-right">{copy.colCompares}</th>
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
                          {getCategoryName(row.categorySlug, CATEGORY_MAP[row.categorySlug]?.name || row.categorySlug)}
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
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                          {row.compareCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
