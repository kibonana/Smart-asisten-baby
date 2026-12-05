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
import { subscribeStoreOrdersInFirestore } from '../services/firestoreSync';
import { getDeviceDashboardReport } from '../storage/deviceStoreDb';
import { STORE_SYNC_WINDOW_EVENT, type StoreSyncEvent } from '../utils/storeSync';
import type { DashboardReport, ReportDateFilter } from '../types';

interface OwnerDashboardViewProps {
  storeId: number;
  staffToken?: string;
}

const FILTER_LABELS: Record<ReportDateFilter, string> = {
  today: 'Laporan Harian (Hari Ini)',
  week: 'Laporan Mingguan (Minggu Ini)',
  month: 'Laporan Bulanan (Bulan Ini)',
  custom: 'Laporan Tanggal Pilihan',
};

export const OwnerDashboardView: React.FC<OwnerDashboardViewProps> = ({
  storeId,
  staffToken,
}) => {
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
    if (isFirebaseConfigured && storeId !== 999901) {
      unsubOrders = subscribeStoreOrdersInFirestore(storeId, () => {
        setSyncNonce((n) => n + 1);
      });
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
      unsubOrders();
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
                .then(async (res) => (res.ok ? ((await res.json()) as { report?: DashboardReport }).report || null : null))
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
          setErrorMsg(err?.message || 'Gagal memuat laporan dashboard dari perangkat.');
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
  }, [storeId, filter, customDate, staffToken, syncNonce]);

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
    filter === 'custom' && customDate ? `Tanggal ${customDate}` : FILTER_LABELS[filter];

  return (
    <div className="space-y-8">
      {/* Filter Header (Harian / Mingguan / Bulanan / Tanggal Pilihan) */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#1E293B]">
            Dashboard Pemilik Toko
          </h2>
          <p className="text-sm text-[#475569]">
            Laporan penjualan (sell-out) produk tiap brand, aktivitas konsumen, dan kepuasan aplikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'today', label: 'Harian' },
              { key: 'week', label: 'Mingguan' },
              { key: 'month', label: 'Bulanan' },
              { key: 'custom', label: 'Pilih Tanggal' },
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
                  1. Laporan Penjualan Brand (Sell-Out)
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                  {activePeriodLabel} · Rekap unit terjual dan omzet per brand dari struk belanja konsumen
                </p>
              </div>

              <label className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={brandQuery}
                  onChange={(e) => setBrandQuery(e.target.value)}
                  placeholder="Cari nama brand atau produk..."
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-full bg-white/95 border border-sky-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8] shadow-xs"
                />
              </label>
            </div>

            {/* 4-Column Brand Sell-Out KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-5">
              <div className="bg-white/95 rounded-3xl border border-emerald-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Total Unit Sell-Out</span>
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.brandSalesSummary.totalUnitsSold}
                </p>
                <p className="text-xs text-slate-500 mt-1">Total barang terjual semua brand</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Total Omzet Penjualan</span>
                  <ShoppingBag className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0369A1] tabular-nums truncate">
                  {formatRupiah(report.brandSalesSummary.totalRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">Nilai sell-out produk periode ini</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Total Transaksi Struk</span>
                  <Receipt className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.brandSalesSummary.totalTransactions}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {report.brandSalesSummary.totalPriorityOrders > 0
                    ? `${report.brandSalesSummary.totalPriorityOrders} Orderan Prioritas`
                    : 'Struk belanja konsumen'}
                </p>
              </div>

              <div className="bg-[#FFFDF5] rounded-3xl border border-[#FDE68A] p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Brand Terlaris</span>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
                <p className="font-display text-xl sm:text-2xl font-bold text-[#1E293B] truncate">
                  {report.brandSalesSummary.topBrandName}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {report.brandSalesSummary.topBrandUnits > 0
                    ? `${report.brandSalesSummary.topBrandUnits} unit terjual`
                    : 'Belum ada transaksi'}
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
                      ? 'Brand atau produk tidak ditemukan'
                      : `Belum ada data sell-out brand pada ${activePeriodLabel.toLowerCase()}`}
                  </p>
                  <p className="text-sm text-[#475569] max-w-md mx-auto">
                    {brandQuery.trim()
                      ? 'Coba kata kunci brand lain atau kosongkan kolom pencarian.'
                      : 'Data penjualan tiap brand akan tercatat otomatis setiap kali konsumen mencetak struk belanja.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-semibold text-[#1E293B]">
                        <th className="py-3 px-4">Nama Brand</th>
                        <th className="py-3 px-4">Produk Terjual</th>
                        <th className="py-3 px-4 text-right">Transaksi</th>
                        <th className="py-3 px-4 text-right">Unit Sell-Out</th>
                        <th className="py-3 px-4 text-right">Porsi</th>
                        <th className="py-3 px-4 text-right">Total Omzet</th>
                        <th className="py-3 px-4 text-right">Rincian</th>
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
                              <td className="py-3 px-4 text-xs text-[#475569] max-w-xs truncate">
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
                                  <span>{isExpanded ? 'Tutup' : 'Detail SKU'}</span>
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
                                      Rincian Produk Sell-Out Brand {row.brand} ({row.products.length} SKU)
                                    </p>
                                    <div className="overflow-x-auto bg-white rounded-2xl border border-sky-200">
                                      <table className="w-full min-w-[480px] text-left border-collapse text-xs">
                                        <thead>
                                          <tr className="bg-[#F0F9FF] border-b border-sky-200 text-[#475569] font-semibold">
                                            <th className="py-2 px-3">Nama Produk</th>
                                            <th className="py-2 px-3">Kategori</th>
                                            <th className="py-2 px-3 text-right">Unit Terjual</th>
                                            <th className="py-2 px-3 text-right">Total Omzet</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-sky-100">
                                          {row.products.map((sku) => (
                                            <tr key={`${sku.productId}-${sku.productName}`}>
                                              <td className="py-2 px-3 font-medium text-[#1E293B]">
                                                {sku.productName}
                                              </td>
                                              <td className="py-2 px-3 text-[#475569]">
                                                {CATEGORY_MAP[sku.categorySlug as keyof typeof CATEGORY_MAP]?.name ||
                                                  sku.categorySlug ||
                                                  '-'}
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
              2. Aktivitas Konsumen
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-5">
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Total Penggunaan Aplikasi</span>
                  <Users className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalAppSessions}
                </p>
                <p className="text-xs text-slate-500 mt-1">Sesi konsumen aktif</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-emerald-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Jumlah Pencarian Produk</span>
                  <Search className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalSearches}
                </p>
                <p className="text-xs text-slate-500 mt-1">Kata kunci dicari</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Jumlah Produk Dilihat</span>
                  <Eye className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalProductViews}
                </p>
                <p className="text-xs text-slate-500 mt-1">Klik detail informasi</p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-amber-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <div className="flex items-center justify-between text-[#475569] mb-2">
                  <span className="text-xs font-semibold">Jumlah Perbandingan AI</span>
                  <GitCompare className="w-4 h-4 text-amber-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums">
                  {report.consumerActivity.totalComparisons}
                </p>
                <p className="text-xs text-slate-500 mt-1">Analisis perbandingan dijalankan</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Most Compared Products */}
              <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
                <h4 className="font-display font-bold text-[#1E293B] mb-3 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0284C7]" />
                  Produk Paling Sering Dibandingkan
                </h4>
                {report.consumerActivity.mostComparedProducts.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Belum ada aktivitas perbandingan produk pada periode ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-sky-100">
                    {report.consumerActivity.mostComparedProducts.map((item) => (
                      <li
                        key={item.productId}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E293B] truncate">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.brand}</p>
                        </div>
                        <span className="font-mono font-bold text-[#0369A1] tabular-nums shrink-0">
                          {item.compareCount}x dibandingkan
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
                  Pencarian yang Tidak Menemukan Produk
                </h4>
                {report.consumerActivity.zeroResultSearches.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Semua pencarian konsumen pada periode ini menemukan produk yang cocok.
                  </p>
                ) : (
                  <ul className="divide-y divide-sky-100">
                    {report.consumerActivity.zeroResultSearches.map((item, idx) => (
                      <li
                        key={idx}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="font-medium text-[#1E293B] truncate">
                          &ldquo;{item.queryText}&rdquo;
                        </span>
                        <span className="font-mono text-xs text-amber-800 font-semibold tabular-nums shrink-0">
                          {item.searchCount}x dicari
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
              3. Kepuasan Konsumen terhadap Aplikasi
            </h3>

            <div className="bg-white/95 rounded-3xl border border-sky-200 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-6 border-b lg:border-b-0 lg:border-r border-sky-100 pb-5 lg:pb-0 lg:pr-6">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Total Penilaian Masuk</p>
                  <p className="font-mono text-3xl font-bold text-[#1E293B] tabular-nums mt-1">
                    {report.satisfaction.totalRatings}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Rata-Rata Penilaian</p>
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
                    label: 'Sangat Puas (3 Bintang)',
                    count: report.satisfaction.star3Count,
                    pct: report.satisfaction.star3Pct,
                    barColor: 'bg-emerald-500',
                  },
                  {
                    stars: 2,
                    label: 'Cukup Puas (2 Bintang)',
                    count: report.satisfaction.star2Count,
                    pct: report.satisfaction.star2Pct,
                    barColor: 'bg-sky-500',
                  },
                  {
                    stars: 1,
                    label: 'Kurang Puas (1 Bintang)',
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
                4. Laporan Aktivitas Produk
              </h3>
            </div>

            <div className="bg-[#F0F9FF] border border-sky-200 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-[#1E293B]">
              <Info className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
              <p>
                <strong>Catatan Penting:</strong> Data produk yang paling sering dilihat dan
                dibandingkan di bawah ini merupakan data interaksi penggunaan aplikasi. Untuk data
                penjualan aktual tiap merek, lihat bagian <strong>1. Laporan Penjualan Brand (Sell-Out)</strong> di atas.
              </p>
            </div>

            <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-semibold text-[#1E293B]">
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">Harga Toko</th>
                      <th className="py-3 px-4 text-right">Stok</th>
                      <th className="py-3 px-4 text-right">Dilihat</th>
                      <th className="py-3 px-4 text-right">Dibandingkan</th>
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
                          {CATEGORY_MAP[row.categorySlug]?.name || row.categorySlug}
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
