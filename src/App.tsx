import { useCallback, useEffect, useState } from 'react';
import { Lock, WifiOff } from 'lucide-react';
import { ComparisonResultView } from './components/ComparisonResultView';
import { ConsumerCatalogView } from './components/ConsumerCatalogView';
import { DeveloperPortalView } from './components/DeveloperPortalView';
import { LandingView } from './components/LandingView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RatingView } from './components/RatingView';
import { StaffPortalView } from './components/StaffPortalView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  bindDeviceToStore,
  getDeviceMeta,
  getHomeAdsForDevice,
  hasDeviceSessionRated,
  logDeviceActivity,
  refreshBoundStoreInfo,
  revokeDeviceMediaUrls,
} from './storage/deviceStoreDb';
import type { HomeAdsPayload, ProductRecord, StorePublicInfo } from './types';

type AppView = 'landing' | 'catalog' | 'compare' | 'rating' | 'staff' | 'developer';

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const EMPTY_HOME_ADS: HomeAdsPayload = {
  hasAds: false,
  hasVideoAds: false,
  hasBannerAds: false,
  adSource: 'none',
  topVideos: [],
  bottomVideos: [],
  banners: [],
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [view, setView] = useState<AppView>('landing');
  const [selectedStore, setSelectedStore] = useState<StorePublicInfo | null>(null);
  const [homeAds, setHomeAds] = useState<HomeAdsPayload>(EMPTY_HOME_ADS);
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [selectedProducts, setSelectedProducts] = useState<ProductRecord[]>([]);
  const [alreadyRated, setAlreadyRated] = useState(false);

  const loadStoresAndBind = useCallback(async () => {
    const meta = await getDeviceMeta().catch(() => null);
    if (meta?.storeInfo) {
      setSelectedStore(meta.storeInfo);
    }

    const urlToko =
      typeof window !== 'undefined'
        ? Number(new URLSearchParams(window.location.search).get('toko'))
        : 0;

    try {
      const res = await fetch('/api/stores');
      const data = await res.json();
      if (!res.ok) return;
      const list = (data.stores || []) as StorePublicInfo[];

      let targetStore: StorePublicInfo | null = null;
      if (meta?.boundStoreId) {
        // Keep device bound to its own store (Toko A stays Toko A, Toko B stays Toko B)
        targetStore = list.find((s) => s.id === meta.boundStoreId) || meta.storeInfo || null;
        if (targetStore) {
          await refreshBoundStoreInfo(targetStore);
        }
      } else {
        targetStore =
          (Number.isInteger(urlToko) && urlToko > 0
            ? list.find((s) => s.id === urlToko)
            : undefined) ||
          list.find((s) => s.isSubscriptionValid) ||
          list[0] ||
          null;
        if (targetStore) {
          await bindDeviceToStore(targetStore, { seedFromServerIfEmpty: true });
        }
      }

      if (targetStore) {
        setSelectedStore(targetStore);
      }
    } catch {
      // Offline fallback already loaded from device meta
    }
  }, []);

  const loadHomeAds = useCallback(async () => {
    try {
      const payload = await getHomeAdsForDevice(selectedStore);
      setHomeAds(payload);
    } catch {
      setHomeAds(EMPTY_HOME_ADS);
    }
  }, [selectedStore]);

  useEffect(() => {
    loadStoresAndBind();
  }, [loadStoresAndBind]);

  useEffect(() => {
    loadHomeAds();
    return () => {
      revokeDeviceMediaUrls();
    };
  }, [loadHomeAds]);

  // Persist bound store ID in URL query
  useEffect(() => {
    if (selectedStore?.id && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('toko', String(selectedStore.id));
      window.history.replaceState({}, '', url.toString());
    }
  }, [selectedStore?.id]);

  // Log consumer session start in device IndexedDB
  useEffect(() => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) return;
    logDeviceActivity(selectedStore.id, sessionId, 'app_session_start', null, {}).catch(() => {});
  }, [selectedStore, sessionId]);

  useEffect(() => {
    if (!selectedStore) {
      setAlreadyRated(false);
      return;
    }
    hasDeviceSessionRated(selectedStore.id, sessionId)
      .then((rated) => setAlreadyRated(rated))
      .catch(() => {});
  }, [selectedStore, sessionId]);

  const handleToggleSelectProduct = (product: ProductRecord) => {
    setSelectedProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        return prev.filter((p) => p.id !== product.id);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, product];
    });
  };

  const handleResetKioskSession = () => {
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    setSelectedProducts([]);
    setAlreadyRated(false);
    setView('landing');
  };

  const handleGuardConsumerNav = (targetView: 'catalog' | 'rating') => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    setView(targetView);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F9FC] text-slate-900">
      {/* Top Bar Contract: Zone 1 (Brand) — Zone 2 (Nav Links) — Zone 3 (PWA Install + Action + Pengembang) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setView('landing')}
            className="font-display text-base sm:text-xl font-bold tracking-tight text-[#0F4C81] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Smart Baby Assistant
          </button>

          <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setView('landing')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'landing' ? 'text-[#1D63DC] font-semibold' : ''
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => handleGuardConsumerNav('catalog')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'catalog' ? 'text-[#1D63DC] font-semibold' : ''
              }`}
            >
              Katalog Produk
            </button>
            <button
              type="button"
              onClick={() => handleGuardConsumerNav('rating')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'rating' ? 'text-[#1D63DC] font-semibold' : ''
              }`}
            >
              Penilaian Aplikasi
            </button>
            <button
              type="button"
              onClick={() => setView('staff')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'staff' ? 'text-[#1D63DC] font-semibold' : ''
              }`}
            >
              Pegawai Toko
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => handleGuardConsumerNav(view === 'catalog' ? 'rating' : 'catalog')}
              className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {view === 'catalog' ? 'Beri Penilaian' : 'Belanja Sekarang'}
            </button>

            <button
              type="button"
              onClick={() => setView('developer')}
              className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 py-1.5 rounded-lg ${
                view === 'developer'
                  ? 'text-slate-900 bg-slate-100 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Akses Pengembang (Terkunci)"
            >
              <Lock className="w-3 h-3" />
              <span className="hidden sm:inline">Pengembang</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Navigation Strip for HP screens */}
        <div className="flex md:hidden items-center justify-around border-t border-slate-100 bg-white px-2 py-1.5 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setView('landing')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              view === 'landing' ? 'bg-sky-50 text-[#1D63DC] font-semibold' : ''
            }`}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => handleGuardConsumerNav('catalog')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              view === 'catalog' ? 'bg-sky-50 text-[#1D63DC] font-semibold' : ''
            }`}
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => handleGuardConsumerNav('rating')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              view === 'rating' ? 'bg-sky-50 text-[#1D63DC] font-semibold' : ''
            }`}
          >
            Penilaian
          </button>
          <button
            type="button"
            onClick={() => setView('staff')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              view === 'staff' ? 'bg-sky-50 text-[#1D63DC] font-semibold' : ''
            }`}
          >
            Pegawai
          </button>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900 flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            Mode Offline: Data katalog &amp; iklan lokal perangkat tetap dapat dibuka. Sambungkan
            internet untuk memakai analisis AI.
          </span>
        </div>
      )}

      <div className="flex-1">
        {view === 'landing' && (
          <LandingView
            selectedStore={selectedStore}
            homeAds={homeAds}
            onSelectConsumer={() => handleGuardConsumerNav('catalog')}
            onSelectStaff={() => {
              if (!selectedStore || !selectedStore.isSubscriptionValid) return;
              setView('staff');
            }}
          />
        )}

        {view === 'catalog' && selectedStore && selectedStore.isSubscriptionValid && (
          <ConsumerCatalogView
            store={selectedStore}
            sessionId={sessionId}
            selectedProducts={selectedProducts}
            onToggleSelectProduct={handleToggleSelectProduct}
            onResetSelection={() => setSelectedProducts([])}
            onStartAIComparison={() => setView('compare')}
            onOpenRating={() => setView('rating')}
            onBackHome={() => setView('landing')}
          />
        )}

        {view === 'compare' && selectedStore && selectedStore.isSubscriptionValid && (
          <ComparisonResultView
            store={selectedStore}
            sessionId={sessionId}
            selectedProducts={selectedProducts}
            onBackToCatalog={() => setView('catalog')}
            onRemoveProduct={handleToggleSelectProduct}
            onOpenRating={() => setView('rating')}
          />
        )}

        {view === 'rating' && selectedStore && selectedStore.isSubscriptionValid && (
          <RatingView
            storeId={selectedStore.id}
            storeName={selectedStore.name}
            sessionId={sessionId}
            alreadyRated={alreadyRated}
            onRatedSuccess={() => setAlreadyRated(true)}
            onBackToCatalog={() => setView('catalog')}
            onResetKioskSession={handleResetKioskSession}
          />
        )}

        {view === 'staff' && (
          <StaffPortalView
            selectedStore={selectedStore}
            onBackHome={() => setView('landing')}
            onStoreAuthenticated={(store) => {
              setSelectedStore(store);
              setSelectedProducts([]);
              setSessionId(createSessionId());
              setAlreadyRated(false);
            }}
            onAdsChanged={loadHomeAds}
          />
        )}

        {view === 'developer' && (
          <DeveloperPortalView
            onBackHome={() => setView('landing')}
            onStoresChanged={loadStoresAndBind}
            onAdsChanged={loadHomeAds}
          />
        )}
      </div>
    </div>
  );
}
