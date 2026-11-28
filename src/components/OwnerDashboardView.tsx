import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Calendar,
  Eye,
  GitCompare,
  Info,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { CATEGORY_MAP, formatRupiah } from '../constants/categories';
import { getDeviceDashboardReport } from '../storage/deviceStoreDb';
import type { DashboardReport, ReportDateFilter } from '../types';

interface OwnerDashboardViewProps {
  storeId: number;
}

export const OwnerDashboardView: React.FC<OwnerDashboardViewProps> = ({ storeId }) => {
  const [filter, setFilter] = useState<ReportDateFilter>('today');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadReport = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const nextReport = await getDeviceDashboardReport(storeId, filter, customDate);
        if (!cancelled) {
          setReport(nextReport);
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
  }, [storeId, filter, customDate]);

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Dashboard Pemilik Toko
          </h2>
          <p className="text-sm text-slate-600">
            Ringkasan aktivitas konsumen, kepuasan aplikasi, dan interaksi produk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'today', label: 'Hari Ini' },
              { key: 'week', label: 'Minggu Ini' },
              { key: 'month', label: 'Bulan Ini' },
              { key: 'custom', label: 'Pilih Tanggal' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === item.key
                  ? 'bg-[#1D63DC] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}

          {filter === 'custom' && (
            <label className="inline-flex items-center gap-2 bg-white border border-slate-300 rounded-xl px-3 min-h-[44px]">
              <Calendar className="w-4 h-4 text-slate-500" />
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="text-sm font-mono text-slate-900 bg-transparent focus:outline-none"
              />
            </label>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      )}

      {report && (
        <>
          {/* 1. AKTIVITAS KONSUMEN - KPI GRID */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              1. Aktivitas Konsumen
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold">Total Penggunaan Aplikasi</span>
                  <Users className="w-4 h-4 text-sky-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {report.consumerActivity.totalAppSessions}
                </p>
                <p className="text-xs text-slate-500 mt-1">Sesi konsumen aktif</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold">Jumlah Pencarian Produk</span>
                  <Search className="w-4 h-4 text-sky-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {report.consumerActivity.totalSearches}
                </p>
                <p className="text-xs text-slate-500 mt-1">Kata kunci dicari</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold">Jumlah Produk Dilihat</span>
                  <Eye className="w-4 h-4 text-sky-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {report.consumerActivity.totalProductViews}
                </p>
                <p className="text-xs text-slate-500 mt-1">Klik detail informasi</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold">Jumlah Perbandingan AI</span>
                  <GitCompare className="w-4 h-4 text-sky-600" />
                </div>
                <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {report.consumerActivity.totalComparisons}
                </p>
                <p className="text-xs text-slate-500 mt-1">Analisis perbandingan dijalankan</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Most Compared Products */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h4 className="font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-sky-600" />
                  Produk Paling Sering Dibandingkan
                </h4>
                {report.consumerActivity.mostComparedProducts.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Belum ada aktivitas perbandingan produk pada periode ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {report.consumerActivity.mostComparedProducts.map((item) => (
                      <li
                        key={item.productId}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.brand}</p>
                        </div>
                        <span className="font-mono font-bold text-[#0F4C81] tabular-nums shrink-0">
                          {item.compareCount}x dibandingkan
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Zero-Result Searches */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h4 className="font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Search className="w-4 h-4 text-amber-600" />
                  Pencarian yang Tidak Menemukan Produk
                </h4>
                {report.consumerActivity.zeroResultSearches.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Semua pencarian konsumen pada periode ini menemukan produk yang cocok.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {report.consumerActivity.zeroResultSearches.map((item, idx) => (
                      <li
                        key={idx}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="font-medium text-slate-900 truncate">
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

          {/* 2. KEPUASAN KONSUMEN */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              2. Kepuasan Konsumen terhadap Aplikasi
            </h3>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-6 border-b lg:border-b-0 lg:border-r border-slate-100 pb-5 lg:pb-0 lg:pr-6">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Total Penilaian Masuk</p>
                  <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums mt-1">
                    {report.satisfaction.totalRatings}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Rata-Rata Penilaian</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
                    <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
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
                    barColor: 'bg-emerald-600',
                  },
                  {
                    stars: 2,
                    label: 'Cukup Puas (2 Bintang)',
                    count: report.satisfaction.star2Count,
                    pct: report.satisfaction.star2Pct,
                    barColor: 'bg-sky-600',
                  },
                  {
                    stars: 1,
                    label: 'Kurang Puas (1 Bintang)',
                    count: report.satisfaction.star1Count,
                    pct: report.satisfaction.star1Pct,
                    barColor: 'bg-amber-600',
                  },
                ].map((row) => (
                  <div key={row.stars} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800">{row.label}</span>
                      <span className="font-mono text-slate-900 font-semibold tabular-nums">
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

          {/* 3. LAPORAN PRODUK */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-slate-900">
                3. Laporan Aktivitas Produk
              </h3>
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-sky-950">
              <Info className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
              <p>
                <strong>Catatan Penting:</strong> Data produk yang paling sering dilihat dan
                dibandingkan di bawah ini merupakan data aktivitas penggunaan aplikasi, bukan bukti
                langsung bahwa produk tersebut terjual di kasir.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">Harga Toko</th>
                      <th className="py-3 px-4 text-right">Stok</th>
                      <th className="py-3 px-4 text-right">Dilihat</th>
                      <th className="py-3 px-4 text-right">Dibandingkan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.productReport.slice(0, 20).map((row) => (
                      <tr key={row.productId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          <p className="text-xs text-slate-500">{row.brand}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {CATEGORY_MAP[row.categorySlug]?.name || row.categorySlug}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-slate-900">
                          {formatRupiah(row.storePrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.stockQty}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                          {row.viewCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-indigo-700">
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
