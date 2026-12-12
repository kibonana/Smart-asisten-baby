import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Crosshair,
  HeartPulse,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Store,
  User,
  Utensils,
  X,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  formatDistanceLabel,
  formatRupiah,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type {
  BusinessCategoryRecord,
  ConsumerAccount,
  SalesOrderRecord,
  StorePublicInfo,
} from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark } from './MockupIcons';

interface ConsumerStoreSelectorViewProps {
  consumer: ConsumerAccount;
  isOnline: boolean;
  onSelectStore: (store: StorePublicInfo) => void;
  onLogout: () => void;
}

type DiscoveryMode = 'manual' | 'nearby';

function getCategoryTileVisual(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('supermarket')) {
    return {
      bg: 'bg-emerald-50 border-emerald-200',
      icon: <ShoppingBasket className="w-6 h-6 text-emerald-600" />,
    };
  }
  if (lower.includes('minimarket') || lower.includes('swalayan')) {
    return {
      bg: 'bg-rose-50 border-rose-200',
      icon: <Store className="w-6 h-6 text-rose-600" />,
    };
  }
  if (lower.includes('apotek') || lower.includes('obat') || lower.includes('kesehatan')) {
    return {
      bg: 'bg-sky-50 border-sky-200',
      icon: <HeartPulse className="w-6 h-6 text-sky-600" />,
    };
  }
  if (lower.includes('makan') || lower.includes('kuliner') || lower.includes('sayur') || lower.includes('buah')) {
    return {
      bg: 'bg-amber-50 border-amber-200',
      icon: <Utensils className="w-6 h-6 text-amber-600" />,
    };
  }
  if (lower.includes('kosmetik') || lower.includes('kecantikan')) {
    return {
      bg: 'bg-violet-50 border-violet-200',
      icon: <Sparkles className="w-6 h-6 text-violet-600" />,
    };
  }
  return {
    bg: 'bg-orange-50 border-orange-200',
    icon: <Package className="w-6 h-6 text-orange-600" />,
  };
}

/** Compact vector aisle thumbnail matching the mockup store card visual */
const StoreAisleThumbnail: React.FC<{ accent?: 'sky' | 'emerald' }> = ({
  accent = 'sky',
}) => (
  <div
    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border shrink-0 flex items-center justify-center relative ${
      accent === 'emerald'
        ? 'bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#E0F2FE] border-emerald-200'
        : 'bg-gradient-to-br from-[#F0F9FF] via-[#E0F2FE] to-[#FEF9C3]/70 border-sky-200'
    }`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
      <rect x="8" y="18" width="18" height="44" rx="3" fill="#CBD5E1" fillOpacity="0.65" />
      <rect x="11" y="23" width="12" height="5" rx="1.5" fill="#F87171" fillOpacity="0.85" />
      <rect x="11" y="33" width="12" height="5" rx="1.5" fill="#38BDF8" fillOpacity="0.85" />
      <rect x="11" y="43" width="12" height="5" rx="1.5" fill="#34D399" fillOpacity="0.85" />

      <rect x="54" y="18" width="18" height="44" rx="3" fill="#CBD5E1" fillOpacity="0.65" />
      <rect x="57" y="23" width="12" height="5" rx="1.5" fill="#FBBF24" fillOpacity="0.9" />
      <rect x="57" y="33" width="12" height="5" rx="1.5" fill="#60A5FA" fillOpacity="0.85" />
      <rect x="57" y="43" width="12" height="5" rx="1.5" fill="#A78BFA" fillOpacity="0.8" />

      <path d="M26 62L33 34H47L54 62H26Z" fill="#FFFFFF" fillOpacity="0.85" />
      <path d="M35 62L38 40H42L45 62H35Z" fill="#10B981" fillOpacity="0.35" />
      <rect x="31" y="12" width="18" height="14" rx="4" fill="#DC2626" />
      <path
        d="M36 22c3.5 1 6.5-.8 8-3.8l1.2.6.3-3-3 1 1 .6c-1.3 2.5-4 4-7.5 4.6Z"
        fill="#FACC15"
      />
    </svg>
  </div>
);

/** Priority cashier lane hero illustration matching the consumer home mockup */
const HeroPriorityCashierGraphic: React.FC = () => (
  <svg
    viewBox="0 0 180 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-36 sm:w-44 h-auto shrink-0 select-none"
    aria-hidden="true"
  >
    {/* Background Shelf Silhouette */}
    <rect x="12" y="14" width="156" height="94" rx="14" fill="#FFFFFF" fillOpacity="0.6" />
    <rect x="134" y="24" width="30" height="62" rx="4" fill="#E2E8F0" />
    <rect x="138" y="31" width="22" height="6" rx="2" fill="#FDBA74" />
    <rect x="138" y="43" width="22" height="6" rx="2" fill="#86EFAC" />
    <rect x="138" y="55" width="22" height="6" rx="2" fill="#93C5FD" />

    {/* Green Priority Sign */}
    <rect x="78" y="10" width="76" height="24" rx="6" fill="#059669" />
    <text
      x="116"
      y="20"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="7"
      fontWeight="800"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      Jalur Prioritas
    </text>
    <text
      x="116"
      y="29"
      textAnchor="middle"
      fill="#D1FAE5"
      fontSize="7"
      fontWeight="800"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      Duluin
    </text>

    {/* Mini Traffic Light (Green) */}
    <rect x="82" y="42" width="12" height="26" rx="4" fill="#1E293B" />
    <circle cx="88" cy="48" r="2.5" fill="#475569" />
    <circle cx="88" cy="55" r="2.5" fill="#475569" />
    <circle cx="88" cy="62" r="2.8" fill="#22C55E" />

    {/* Cashier + Priority Desk */}
    <circle cx="116" cy="55" r="8" fill="#FDE68A" />
    <path d="M104 75c0-6 5-10 12-10s12 4 12 10v4h-24v-4Z" fill="#0284C7" />
    <rect x="92" y="75" width="52" height="24" rx="5" fill="#10B981" />
    <rect x="98" y="68" width="12" height="8" rx="1.5" fill="#334155" />

    {/* Priority Customer with Bag */}
    <circle cx="44" cy="46" r="10" fill="#FED7AA" />
    <path d="M35 42c2-6 14-7 17 0 0-5-4-9-9-9-4 0-8 4-8 9Z" fill="#1E293B" />
    <path d="M29 73c0-9 6-15 15-15s15 6 15 15v32H29V73Z" fill="#EF4444" />
    <rect x="44" y="70" width="22" height="22" rx="4" fill="#D97706" />
    <path d="M50 70v-4a5 5 0 0 1 10 0v4" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />

    {/* Green Verified Badge */}
    <circle cx="67" cy="48" r="7.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
    <path
      d="M63.5 48l2.5 2.5 4.5-4.5"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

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
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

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

  // Real active orders from this device for the signed-in consumer (never fabricated!)
  const realActiveOrders = useMemo(() => {
    if (typeof window === 'undefined' || !window.localStorage || allStores.length === 0) {
      return [];
    }
    const cleanPhone = (consumer.phone || '').replace(/\D+/g, '');
    if (!cleanPhone) return [];
    const results: Array<{ order: SalesOrderRecord; store: StorePublicInfo }> = [];
    for (const store of allStores) {
      try {
        const raw = window.localStorage.getItem(`duluin_repo_v1:store:${store.id}:orders`);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as SalesOrderRecord[];
        if (!Array.isArray(parsed)) continue;
        for (const order of parsed) {
          const orderPhone = (order.whatsappNumber || '').replace(/\D+/g, '');
          if (order.status === 'incoming' && orderPhone === cleanPhone) {
            results.push({ order, store });
          }
        }
      } catch {
        // ignore storage parse error
      }
    }
    results.sort((a, b) => Date.parse(b.order.createdAt) - Date.parse(a.order.createdAt));
    return results.slice(0, 2);
  }, [allStores, consumer.phone]);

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
        'Browser Anda tidak mendukung fitur GPS. Silakan gunakan pencarian manual atau filter wilayah.'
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
              'Belum ada toko aktif dengan koordinat lokasi terdekat. Silakan pilih dari daftar toko di bawah.'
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
            'Izin akses lokasi GPS ditolak oleh browser. Aktifkan izin lokasi atau pilih toko secara manual.'
          );
        } else {
          setNearbyError(
            'Lokasi GPS tidak dapat dideteksi saat ini. Coba lagi atau pilih toko secara manual.'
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

  const activeFilterCount =
    (provinceFilter ? 1 : 0) + (cityFilter ? 1 : 0) + (categoryFilter ? 1 : 0);

  const locationSubtitle =
    [cityFilter, provinceFilter].filter(Boolean).join(', ') ||
    `Halo, ${consumer.name} · ${consumer.phone}`;

  const visibleCategories = categories.slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col">
      <main className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-5 pb-28 space-y-4 overflow-x-clip">
        {/* 1. CLEAN MOBILE-FIRST HEADER BAR */}
        <header className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/90 px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500 leading-tight">
                  Lokasi &amp; Akun Konsumen:
                </p>
                <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] leading-snug break-words">
                  {locationSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <LanguageSwitcher />
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                aria-label="Profil Akun Konsumen"
                className="w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <User className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Keluar"
                aria-label="Keluar"
                className="w-9 h-9 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Input + Filter Drawer Toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => {
                  setSearchFilter(e.target.value);
                  if (mode !== 'manual') setMode('manual');
                }}
                placeholder="Cari toko, supermarket, atau kebutuhan harian..."
                className="w-full min-h-[42px] pl-10 pr-8 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter('')}
                  aria-label="Hapus kata kunci"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFilterDrawerOpen((v) => !v)}
              aria-label="Filter Wilayah dan Kategori"
              className={`relative min-h-[42px] px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                filterDrawerOpen || activeFilterCount > 0
                  ? 'bg-[#E0F2FE] border-sky-300 text-[#0369A1]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#0284C7] text-white text-[10px] font-black flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Expandable Regional / Category Filter Bar */}
          {filterDrawerOpen && (
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Provinsi
                  </label>
                  <select
                    value={provinceFilter}
                    onChange={(e) => {
                      setProvinceFilter(e.target.value);
                      setMode('manual');
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm text-[#1E293B] focus:border-sky-400 focus:outline-none"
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
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    value={cityFilter}
                    onChange={(e) => {
                      setCityFilter(e.target.value);
                      setMode('manual');
                    }}
                    placeholder="Ketik nama kota..."
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm text-[#1E293B] focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Kategori Usaha
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setMode('manual');
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm text-[#1E293B] focus:border-sky-400 focus:outline-none"
                  >
                    <option value="">Semua Kategori</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {(provinceFilter || cityFilter || categoryFilter || searchFilter) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[34px] px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadStoresAndCategories()}
                  className="min-h-[34px] px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Segarkan</span>
                </button>
              </div>
            </div>
          )}
        </header>

        {/* 2. HERO BANNER: "Belanja Tanpa Antre, Duluin Aja!" */}
        <section className="rounded-2xl bg-gradient-to-r from-[#FFF8E7] via-[#FEF9EE] to-[#ECFDF5] border border-amber-200/80 p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="inline-flex items-center gap-1.5">
              <DuluinLogoMark className="w-6 h-6 shrink-0" />
              <span className="font-display text-sm sm:text-base font-black text-[#DC2626] tracking-tight">
                Duluin
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-black text-[#1E293B] leading-tight">
              Belanja Tanpa Antre, Duluin Aja!
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] leading-snug max-w-md">
              Ambil belanjaan di jalur prioritas khusus tanpa antrean kasir.
            </p>
          </div>
          <HeroPriorityCashierGraphic />
        </section>

        {/* 3. CATEGORY ICON GRID + JALUR PRIORITAS & SEMUA TOKO */}
        <section className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5 bg-white/95 rounded-2xl border border-slate-200/80 p-3 sm:p-4 shadow-xs">
          {visibleCategories.map((cat) => {
            const active =
              mode === 'manual' &&
              categoryFilter.trim().toLowerCase() === cat.name.trim().toLowerCase();
            const visual = getCategoryTileVisual(cat.name);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setMode('manual');
                  setCategoryFilter((prev) =>
                    prev.trim().toLowerCase() === cat.name.trim().toLowerCase() ? '' : cat.name
                  );
                }}
                className="flex flex-col items-center gap-1.5 text-center cursor-pointer group"
              >
                <span
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 ${
                    active
                      ? 'bg-[#E0F2FE] border-[#0284C7] ring-2 ring-sky-200 shadow-xs'
                      : visual.bg
                  }`}
                >
                  {visual.icon}
                </span>
                <span
                  className={`text-[11px] font-bold leading-tight break-words ${
                    active ? 'text-[#0369A1]' : 'text-[#334155]'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}

          {/* Jalur Prioritas (GPS Terdekat) */}
          <button
            type="button"
            onClick={() => {
              setMode('nearby');
              if (nearbyResults.length === 0 && !locatingNearby) {
                handleFindNearby();
              }
            }}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer group"
          >
            <span
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 ${
                mode === 'nearby'
                  ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200 shadow-xs'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-600'
              }`}
            >
              <Compass className="w-6 h-6" />
            </span>
            <span
              className={`text-[11px] font-bold leading-tight ${
                mode === 'nearby' ? 'text-emerald-700' : 'text-[#334155]'
              }`}
            >
              Jalur Prioritas
            </span>
          </button>

          {/* Semua Toko */}
          <button
            type="button"
            onClick={() => {
              setMode('manual');
              handleResetFilters();
            }}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer group"
          >
            <span
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 ${
                mode === 'manual' && !categoryFilter && !provinceFilter && !cityFilter && !searchFilter
                  ? 'bg-[#E0F2FE] border-[#0284C7] text-[#0369A1] ring-2 ring-sky-200 shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <LayoutGrid className="w-6 h-6" />
            </span>
            <span className="text-[11px] font-bold leading-tight text-[#334155]">Semua Toko</span>
          </button>
        </section>

        {/* 4. REAL ACTIVE CONSUMER ORDERS ON THIS DEVICE (ONLY SHOWN IF REAL ORDERS EXIST) */}
        {realActiveOrders.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] px-0.5">
              Pesanan Berjalan
            </h2>
            <div className="space-y-2.5">
              {realActiveOrders.map(({ order, store }) => (
                <div
                  key={order.receiptNumber}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-semibold">
                      Pesanan Sedang Diproses ·{' '}
                      <strong className="text-[#1E293B]">{store.name}</strong>
                    </span>
                    <span className="font-mono font-bold text-[#0369A1]">
                      {formatRupiah(order.totalAmount)}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Diproses di Jalur Prioritas (Duluin)</span>
                  </p>

                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-emerald-600" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div>
                      <p className="text-[11px] text-slate-500">Nomor Pengambilan:</p>
                      <p className="font-mono text-sm font-extrabold text-[#1E293B]">
                        {order.receiptNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectStore(store)}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-300 text-xs font-bold text-[#1E293B] cursor-pointer"
                    >
                      Buka Toko
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. NEARBY OR FILTERED STORE LIST */}
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-2 px-0.5">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                {mode === 'nearby'
                  ? 'Toko Terdekat - Jalur Prioritas'
                  : categoryFilter
                    ? `Toko · ${categoryFilter}`
                    : 'Daftar Toko - Jalur Prioritas'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'nearby'
                  ? nearbyCoords
                    ? `Koordinat GPS: ${nearbyCoords.lat.toFixed(4)}, ${nearbyCoords.lng.toFixed(4)}`
                    : '5 toko terdekat dengan jalur prioritas'
                  : `${filteredManualStores.length} toko siap melayani belanja jalur prioritas`}
              </p>
            </div>

            {mode === 'nearby' ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={locatingNearby}
                  onClick={handleFindNearby}
                  className="text-xs font-extrabold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{locatingNearby ? 'Mencari...' : 'Refresh GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('manual')}
                  className="text-xs font-extrabold text-[#0369A1] hover:underline cursor-pointer"
                >
                  Lihat Semua
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('nearby');
                  if (nearbyResults.length === 0 && !locatingNearby) {
                    handleFindNearby();
                  }
                }}
                className="text-xs font-extrabold text-[#0369A1] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Cari Terdekat</span>
              </button>
            )}
          </div>

          {mode === 'manual' ? (
            <>
              {manualError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              {loadingManual ? (
                <div className="bg-white/95 rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
                  <p className="text-sm font-semibold text-[#475569]">Memuat daftar toko aktif...</p>
                </div>
              ) : filteredManualStores.length === 0 ? (
                <div className="bg-white/95 rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                  <Store className="w-10 h-10 text-sky-300 mx-auto" />
                  <p className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    Belum ada toko yang cocok dengan filter
                  </p>
                  <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
                    Coba ubah pilihan kategori, provinsi, atau kata kunci pencarian untuk melihat toko lain.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[40px] px-5 py-2 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs sm:text-sm font-bold text-[#0369A1] cursor-pointer"
                  >
                    Tampilkan Semua Toko
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredManualStores.map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => onSelectStore(store)}
                      className="w-full group text-left bg-white hover:bg-[#F8FAFC] rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex items-center gap-3.5 sm:gap-4 transition-all cursor-pointer hover:border-sky-300"
                    >
                      <StoreAisleThumbnail accent="sky" />

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                            {store.name}
                          </h3>
                          {store.isBranch && store.branchLabel && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                              {store.branchLabel}
                            </span>
                          )}
                        </div>

                        {(store.city || store.province || store.address) && (
                          <p className="text-xs text-slate-600 flex items-start gap-1 leading-snug">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span>
                              {[store.address, store.city, store.province]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </p>
                        )}

                        <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Jalur Prioritas Duluin Aktif · Bebas Antre</span>
                        </p>

                        <div className="pt-0.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                            {store.businessCategory || 'Toko Harian'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0369A1]">
                            <span>Belanja</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {nearbyError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{nearbyError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('manual')}
                    className="min-h-[36px] px-4 py-1.5 rounded-full bg-white border border-amber-300 text-amber-900 font-bold text-xs cursor-pointer shrink-0"
                  >
                    Lihat Semua Toko
                  </button>
                </div>
              )}

              {locatingNearby ? (
                <div className="bg-white rounded-2xl border border-emerald-200 p-10 text-center space-y-2">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
                  <p className="text-sm font-semibold text-[#475569]">
                    Mencari 5 toko terdekat di sekitar Anda...
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {nearbyResults.map(({ store, distanceKm }, idx) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => onSelectStore(store)}
                      className="w-full group text-left bg-white hover:bg-[#ECFDF5]/40 rounded-2xl border border-emerald-200 p-3.5 sm:p-4 shadow-xs flex items-center gap-3.5 sm:gap-4 transition-all cursor-pointer"
                    >
                      <StoreAisleThumbnail accent="emerald" />

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                            {store.name}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-emerald-900 text-[11px] font-extrabold tabular-nums">
                            #{idx + 1} · {formatDistanceLabel(distanceKm)}
                          </span>
                        </div>

                        {(store.address || store.city || store.province) && (
                          <p className="text-xs text-slate-600 flex items-start gap-1 leading-snug">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>
                              {[store.address, store.city, store.province]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </p>
                        )}

                        <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Jalur Prioritas Duluin Aktif · Bebas Antre</span>
                        </p>

                        <div className="pt-0.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                            {store.businessCategory || 'Toko Harian'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-800">
                            <span>Masuk &amp; Belanja</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* CONSUMER PROFILE MODAL */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full border border-slate-200 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <DuluinLogoMark className="w-8 h-8" />
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                    Akun Konsumen Duluin
                  </h3>
                  <p className="text-[11px] text-emerald-700 font-bold">100% Gratis Selamanya</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="Tutup profil"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
              <p className="text-slate-500">Nama Lengkap</p>
              <p className="font-bold text-sm text-[#1E293B]">{consumer.name}</p>
              <p className="text-slate-500 pt-1">Nomor HP / WhatsApp</p>
              <p className="font-mono font-bold text-sm text-[#1E293B]">{consumer.phone}</p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FIXED BOTTOM 4-TAB NAVIGATION BAR (MOCKUP 2) */}
      <nav
        aria-label="Navigasi Konsumen"
        className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 shadow-[0_-8px_24px_rgba(148,163,184,0.14)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-xl mx-auto px-2 min-h-[62px] grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => {
              setMode('manual');
              setAccountModalOpen(false);
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              mode === 'manual' && !filterDrawerOpen && !accountModalOpen
                ? 'text-[#0284C7] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Store className="w-5 h-5" />
            <span className="text-[11px] leading-none">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('nearby');
              setAccountModalOpen(false);
              if (nearbyResults.length === 0 && !locatingNearby) {
                handleFindNearby();
              }
            }}
            className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              mode === 'nearby'
                ? 'text-emerald-700 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[11px] leading-none">Terdekat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('manual');
              setFilterDrawerOpen((v) => !v);
              setAccountModalOpen(false);
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              filterDrawerOpen
                ? 'text-[#0284C7] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <SlidersHorizontal className="w-5 h-5" />
            <span className="text-[11px] leading-none">Filter</span>
          </button>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              accountModalOpen
                ? 'text-[#0284C7] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] leading-none">Akun</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
