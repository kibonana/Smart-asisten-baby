import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Compass,
  Crosshair,
  Loader2,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  Store,
  Tag,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  formatDistanceLabel,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type { BusinessCategoryRecord, ConsumerAccount, StorePublicInfo } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark } from './MockupIcons';

interface ConsumerStoreSelectorViewProps {
  consumer: ConsumerAccount;
  isOnline: boolean;
  onSelectStore: (store: StorePublicInfo) => void;
  onLogout: () => void;
}

type DiscoveryMode = 'manual' | 'nearby';

export const ConsumerStoreSelectorView: React.FC<ConsumerStoreSelectorViewProps> = ({
  consumer,
  isOnline,
  onSelectStore,
  onLogout,
}) => {
  const [mode, setMode] = useState<DiscoveryMode>('manual');
  const [categories, setCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );

  // Manual discovery filters
  const [provinceFilter, setProvinceFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  const [allStores, setAllStores] = useState<StorePublicInfo[]>([]);
  const [loadingManual, setLoadingManual] = useState(true);
  const [manualError, setManualError] = useState('');

  // Nearby GPS discovery
  const [locatingNearby, setLocatingNearby] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyResults, setNearbyResults] = useState<
    Array<{ store: StorePublicInfo; distanceKm: number }>
  >([]);

  const loadStoresAndCategories = useCallback(async () => {
    setLoadingManual(true);
    setManualError('');
    try {
      const [storesList, catsList] = await Promise.all([
        dataRepository.discoverStores(),
        dataRepository.listBusinessCategories(),
      ]);
      setAllStores(storesList);
      if (catsList.length > 0) {
        setCategories(catsList);
      }
    } catch {
      setManualError('Gagal memuat daftar toko. Periksa koneksi internet Anda.');
    } finally {
      setLoadingManual(false);
    }
  }, []);

  useEffect(() => {
    void loadStoresAndCategories();
  }, [loadStoresAndCategories, isOnline]);

  const filteredManualStores = useMemo(() => {
    const provTarget = provinceFilter.trim().toLowerCase();
    const cityTarget = cityFilter.trim().toLowerCase();
    const catTarget = categoryFilter.trim().toLowerCase();
    const qTarget = searchFilter.trim().toLowerCase();

    return allStores.filter((store) => {
      if (provTarget && (store.province || '').trim().toLowerCase() !== provTarget) {
        return false;
      }
      if (cityTarget && !(store.city || '').trim().toLowerCase().includes(cityTarget)) {
        return false;
      }
      if (catTarget && (store.businessCategory || '').trim().toLowerCase() !== catTarget) {
        return false;
      }
      if (qTarget) {
        const hay = `${store.name} ${store.address || ''} ${store.city || ''} ${store.province || ''} ${store.businessCategory || ''}`.toLowerCase();
        if (!hay.includes(qTarget)) return false;
      }
      return true;
    });
  }, [allStores, provinceFilter, cityFilter, categoryFilter, searchFilter]);

  const handleFindNearby = useCallback(() => {
    setNearbyError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyError(
        'Browser Anda tidak mendukung fitur GPS. Silakan gunakan menu Cari Toko Manual.'
      );
      return;
    }

    setLocatingNearby(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setNearbyCoords({ lat, lng });
        try {
          const nearest = await dataRepository.findNearestStores(lat, lng, 5);
          setNearbyResults(nearest);
          if (nearest.length === 0) {
            setNearbyError(
              'Belum ada toko aktif dengan koordinat lokasi terdekat. Silakan coba Cari Toko Manual.'
            );
          }
        } catch {
          setNearbyError('Gagal menghitung toko terdekat. Silakan coba lagi.');
        } finally {
          setLocatingNearby(false);
        }
      },
      (err) => {
        setLocatingNearby(false);
        if (err.code === err.PERMISSION_DENIED) {
          setNearbyError(
            'Izin akses lokasi GPS ditolak oleh browser. Aktifkan izin lokasi atau pilih Cari Toko Manual.'
          );
        } else {
          setNearbyError(
            'Lokasi GPS tidak dapat dideteksi saat ini. Coba lagi atau gunakan Cari Toko Manual.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  }, []);

  const handleResetFilters = () => {
    setProvinceFilter('');
    setCityFilter('');
    setCategoryFilter('');
    setSearchFilter('');
  };

  return (
    <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-8 pb-28 space-y-5 overflow-x-clip">
      {/* Top Consumer Header */}
      <header className="bg-white/95 backdrop-blur-xs rounded-3xl border border-sky-200 p-4 sm:p-6 shadow-[0_14px_36px_rgba(148,163,184,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <DuluinLogoMark className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-black text-[#1E293B]">
                Duluin
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-extrabold">
                Konsumen
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#475569] leading-snug">
              Halo, <span className="font-bold text-[#1E293B]">{consumer.name}</span> ({consumer.phone}) · Jalur prioritas belanja harian mu
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Mode Switcher: Cari Toko Manual vs Cari Toko Terdekat */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`p-4 sm:p-5 rounded-3xl border text-left flex items-center gap-3.5 transition-all cursor-pointer btn-pastel-spring ${
            mode === 'manual'
              ? 'bg-gradient-to-r from-[#E0F2FE] to-[#ECFDF5] border-[#38BDF8] ring-2 ring-sky-200 shadow-sm'
              : 'bg-white/95 border-sky-200 hover:bg-sky-50/70'
          }`}
        >
          <span
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              mode === 'manual'
                ? 'bg-[#0284C7] text-white'
                : 'bg-[#E0F2FE] text-[#0369A1]'
            }`}
          >
            <Search className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              Cari Toko Manual
            </p>
            <p className="text-xs sm:text-sm text-[#475569] leading-snug">
              Pilih provinsi, kota, dan kategori usaha toko tujuan Anda.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('nearby');
            if (nearbyResults.length === 0 && !locatingNearby) {
              handleFindNearby();
            }
          }}
          className={`p-4 sm:p-5 rounded-3xl border text-left flex items-center gap-3.5 transition-all cursor-pointer btn-pastel-spring ${
            mode === 'nearby'
              ? 'bg-gradient-to-r from-[#ECFDF5] to-[#FEF9C3] border-emerald-400 ring-2 ring-emerald-200 shadow-sm'
              : 'bg-white/95 border-sky-200 hover:bg-emerald-50/50'
          }`}
        >
          <span
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              mode === 'nearby'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#D1FAE5] text-emerald-700'
            }`}
          >
            <Compass className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              Cari Toko Terdekat
            </p>
            <p className="text-xs sm:text-sm text-[#475569] leading-snug">
              Gunakan GPS untuk menampilkan 5 toko terdekat dari posisi Anda.
            </p>
          </div>
        </button>
      </section>

      {/* MODE 1: CARI TOKO MANUAL */}
      {mode === 'manual' && (
        <section className="space-y-4">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 shadow-[0_10px_28px_rgba(148,163,184,0.14)] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                Filter Pencarian Toko
              </h2>
              <div className="flex items-center gap-2">
                {(provinceFilter || cityFilter || categoryFilter || searchFilter) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[36px] px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadStoresAndCategories()}
                  className="min-h-[36px] px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Segarkan</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Provinsi
                </label>
                <select
                  value={provinceFilter}
                  onChange={(e) => setProvinceFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                >
                  <option value="">Semua Provinsi</option>
                  {INDONESIA_PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Kota / Kabupaten
                </label>
                <input
                  type="text"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="Ketik nama kota..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Kategori Usaha
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                >
                  <option value="">Semua Kategori Usaha</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Nama Toko / Alamat
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Cari nama toko..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {manualError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{manualError}</span>
            </div>
          )}

          {loadingManual ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
              <p className="text-sm font-semibold text-[#475569]">Memuat daftar toko aktif...</p>
            </div>
          ) : filteredManualStores.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-3">
              <Store className="w-10 h-10 text-sky-300 mx-auto" />
              <p className="font-display text-lg font-extrabold text-[#1E293B]">
                Belum ada toko yang cocok dengan filter
              </p>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                Coba ubah pilihan provinsi, kota, atau kategori usaha di atas untuk melihat toko lain.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[42px] px-5 py-2 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sm font-bold text-[#0369A1] cursor-pointer"
              >
                Tampilkan Semua Toko
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredManualStores.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => onSelectStore(store)}
                  className="group text-left bg-white/95 hover:bg-[#F0F9FF]/70 rounded-3xl border border-sky-200 p-5 shadow-[0_10px_28px_rgba(148,163,184,0.14)] flex flex-col justify-between gap-4 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span>{store.businessCategory || 'Toko Harian'}</span>
                      </span>
                      {store.isBranch && store.branchLabel && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                          {store.branchLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-extrabold text-[#1E293B] leading-snug break-words">
                      {store.name}
                    </h3>

                    <div className="space-y-1 text-xs sm:text-sm text-[#475569]">
                      {store.address && (
                        <p className="flex items-start gap-1.5 leading-snug">
                          <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                          <span>{store.address}</span>
                        </p>
                      )}
                      {(store.city || store.province) && (
                        <p className="flex items-center gap-1.5 font-semibold text-[#334155]">
                          <Building2 className="w-4 h-4 text-[#059669] shrink-0" />
                          <span>
                            {[store.city, store.province].filter(Boolean).join(', ')}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-sky-100 flex items-center justify-between text-sm font-extrabold text-[#0369A1]">
                    <span>Masuk & Belanja</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* MODE 2: CARI TOKO TERDEKAT (GPS + Haversine Top 5) */}
      {mode === 'nearby' && (
        <section className="space-y-4">
          <div className="bg-white/95 rounded-3xl border border-emerald-200 p-5 shadow-[0_10px_28px_rgba(148,163,184,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                5 Toko Terdekat dari Lokasi Anda
              </h2>
              <p className="text-xs sm:text-sm text-[#475569]">
                {nearbyCoords
                  ? `Koordinat Anda: ${nearbyCoords.lat.toFixed(5)}, ${nearbyCoords.lng.toFixed(5)}`
                  : 'Tekan tombol GPS untuk mendeteksi jarak terdekat secara otomatis.'}
              </p>
            </div>
            <button
              type="button"
              disabled={locatingNearby}
              onClick={handleFindNearby}
              className="min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#A7F3D0] to-[#7DD3FC] border border-emerald-300 text-[#0F172A] font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0 shadow-xs"
            >
              {locatingNearby ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span>{locatingNearby ? 'Mendeteksi Lokasi...' : 'Perbarui Lokasi GPS'}</span>
            </button>
          </div>

          {nearbyError && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <span>{nearbyError}</span>
              </div>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white border border-amber-300 text-amber-900 font-bold text-xs cursor-pointer shrink-0"
              >
                Cari Manual
              </button>
            </div>
          )}

          {locatingNearby ? (
            <div className="bg-white/95 rounded-3xl border border-emerald-200 p-10 text-center space-y-2">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-[#475569]">
                Mencari 5 toko terdekat di sekitar Anda...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nearbyResults.map(({ store, distanceKm }, idx) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => onSelectStore(store)}
                  className="group text-left bg-white/95 hover:bg-[#ECFDF5]/60 rounded-3xl border border-emerald-200 p-5 shadow-[0_10px_28px_rgba(148,163,184,0.14)] flex flex-col justify-between gap-4 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] border border-emerald-300 text-emerald-900 text-xs font-extrabold tabular-nums">
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          #{idx + 1} · {formatDistanceLabel(distanceKm)}
                        </span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
                        {store.businessCategory || 'Toko Harian'}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-extrabold text-[#1E293B] leading-snug break-words">
                      {store.name}
                    </h3>

                    <div className="space-y-1 text-xs sm:text-sm text-[#475569]">
                      {store.address && (
                        <p className="flex items-start gap-1.5 leading-snug">
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{store.address}</span>
                        </p>
                      )}
                      {(store.city || store.province) && (
                        <p className="flex items-center gap-1.5 font-semibold text-[#334155]">
                          <Building2 className="w-4 h-4 text-[#0284C7] shrink-0" />
                          <span>
                            {[store.city, store.province].filter(Boolean).join(', ')}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-emerald-100 flex items-center justify-between text-sm font-extrabold text-emerald-800">
                    <span>Belanja di Toko Ini</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
