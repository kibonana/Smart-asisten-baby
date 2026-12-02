import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Lock, LogOut, WifiOff } from 'lucide-react';
import { CheckoutReceiptView } from './components/CheckoutReceiptView';
import { ComparisonResultView } from './components/ComparisonResultView';
import { ConsumerCatalogView } from './components/ConsumerCatalogView';
import { DeveloperPortalView } from './components/DeveloperPortalView';
import { HomeAdBannerBar } from './components/HomeAdBannerBar';
import { InitialLoginView } from './components/InitialLoginView';
import { LandingView, type BerandaFeatureIntent } from './components/LandingView';
import { PastelBagHeartIcon, ScallopedCloudWave } from './components/MockupIcons';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RatingView } from './components/RatingView';
import { StaffPortalView } from './components/StaffPortalView';
import { AnimatedBabyBackground } from './components/AnimatedBabyBackground';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  bindDeviceToStore,
  getDeviceCustomBackground,
  getDeviceMeta,
  getHomeAdsForDevice,
  hasDeviceSessionRated,
  logDeviceActivity,
  refreshBoundStoreInfo,
  revokeDeviceMediaUrls,
  syncServerProductsToDevice,
} from './storage/deviceStoreDb';
import type {
  CartItem,
  CustomerOrderInfo,
  HomeAdsPayload,
  ProductRecord,
  StorePublicInfo,
} from './types';

type AppView =
  | 'login'
  | 'landing'
  | 'catalog'
  | 'compare'
  | 'checkout'
  | 'rating'
  | 'staff'
  | 'developer';

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getBarcodeStoreIdFromUrl(): number | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const rawQuery = params.get('b') || params.get('toko');
  if (rawQuery) {
    const parsed = Number(rawQuery);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  const pathMatch = window.location.pathname.match(/^\/toko\/(\d+)\/?$/i);
  if (pathMatch) {
    const parsedPath = Number(pathMatch[1]);
    if (Number.isInteger(parsedPath) && parsedPath > 0) return parsedPath;
  }
  return null;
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
  const [barcodeStoreId] = useState<number | null>(() => getBarcodeStoreIdFromUrl());
  const isBarcodeConsumerMode = barcodeStoreId !== null;

  const [view, setView] = useState<AppView>(() => (barcodeStoreId !== null ? 'landing' : 'login'));
  const [selectedStore, setSelectedStore] = useState<StorePublicInfo | null>(null);
  const [lastBoundStoreName, setLastBoundStoreName] = useState<string | null>(null);
  const [initialDevToken, setInitialDevToken] = useState<string | null>(null);
  const [initialOwnerAuth, setInitialOwnerAuth] = useState<{
    store: StorePublicInfo;
    token: string;
  } | null>(null);
  const [barcodeBootLoading, setBarcodeBootLoading] = useState<boolean>(isBarcodeConsumerMode);
  const [barcodeBootError, setBarcodeBootError] = useState('');

  const [homeAds, setHomeAds] = useState<HomeAdsPayload>(EMPTY_HOME_ADS);
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [selectedProducts, setSelectedProducts] = useState<ProductRecord[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [customerOrderInfo, setCustomerOrderInfo] = useState<CustomerOrderInfo | null>(null);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');
  const [catalogIntent, setCatalogIntent] = useState<BerandaFeatureIntent | null>(null);

  const syncStoreBackground = useCallback(
    async (storeId: number, preferServer = false) => {
      if (preferServer) {
        try {
          const res = await fetch(`/api/stores/${storeId}/background`);
          if (res.ok) {
            const data = await res.json();
            if (typeof data.backgroundUrl === 'string') {
              setCustomBackgroundUrl(data.backgroundUrl);
              return;
            }
          }
        } catch {
          // Offline fallback below
        }
      }
      try {
        const localBg = await getDeviceCustomBackground(storeId);
        if (localBg) {
          setCustomBackgroundUrl(localBg);
          return;
        }
        if (!preferServer) {
          const res = await fetch(`/api/stores/${storeId}/background`);
          if (res.ok) {
            const data = await res.json();
            setCustomBackgroundUrl(typeof data.backgroundUrl === 'string' ? data.backgroundUrl : '');
            return;
          }
        }
        setCustomBackgroundUrl('');
      } catch {
        setCustomBackgroundUrl('');
      }
    },
    []
  );

  // Initialize either barcode consumer mode (?b=<storeId>) or load local bound store hint for login screen
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (barcodeStoreId !== null) {
        setBarcodeBootLoading(true);
        setBarcodeBootError('');
        try {
          const res = await fetch(`/api/stores/${barcodeStoreId}`);
          const data = await res.json();
          if (!res.ok || !data?.store) {
            throw new Error(data?.error || 'Toko dari barcode ini tidak ditemukan.');
          }
          const store = data.store as StorePublicInfo;
          if (!cancelled) {
            setSelectedStore(store);
          }

          // Cache products locally too so consumer gets smooth browsing even if signal flickers
          try {
            const prodRes = await fetch(`/api/products?storeId=${store.id}`);
            if (prodRes.ok) {
              const prodData = await prodRes.json();
              if (Array.isArray(prodData.products)) {
                await bindDeviceToStore(store, { seedFromServerIfEmpty: false });
                await syncServerProductsToDevice(store.id, prodData.products as ProductRecord[]);
              }
            }
          } catch {
            // Keep working with whatever is cached or live fetch
          }

          await syncStoreBackground(store.id, true);
        } catch (err: any) {
          if (!cancelled) {
            // Offline fallback if same store was previously cached on this device
            const meta = await getDeviceMeta().catch(() => null);
            if (meta?.storeInfo && meta.storeInfo.id === barcodeStoreId) {
              setSelectedStore(meta.storeInfo);
              await syncStoreBackground(meta.storeInfo.id, false);
            } else {
              setBarcodeBootError(
                err?.message || 'Gagal memuat toko dari barcode. Periksa koneksi internet Anda.'
              );
            }
          }
        } finally {
          if (!cancelled) {
            setBarcodeBootLoading(false);
          }
        }
        return;
      }

      // Normal app startup: read local device binding metadata so last store info persists across reboots
      const meta = await getDeviceMeta().catch(() => null);
      if (cancelled) return;
      if (meta?.storeInfo) {
        let resolvedStore = meta.storeInfo;
        try {
          const res = await fetch(`/api/stores/${meta.storeInfo.id}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.store) {
              resolvedStore = data.store as StorePublicInfo;
              await refreshBoundStoreInfo(resolvedStore);
            }
          }
        } catch {
          // keep local device store info if offline
        }
        if (cancelled) return;
        if (resolvedStore.isRegistered) {
          setLastBoundStoreName(resolvedStore.name);
          const bg = await getDeviceCustomBackground(resolvedStore.id).catch(() => '');
          if (!cancelled && bg) {
            setCustomBackgroundUrl(bg);
          }
        }
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, [barcodeStoreId, syncStoreBackground]);

  const loadHomeAds = useCallback(async () => {
    try {
      const payload = await getHomeAdsForDevice(selectedStore, {
        preferServer: isBarcodeConsumerMode,
      });
      setHomeAds(payload);
    } catch {
      setHomeAds(EMPTY_HOME_ADS);
    }
  }, [selectedStore, isBarcodeConsumerMode]);

  useEffect(() => {
    loadHomeAds();
    return () => {
      revokeDeviceMediaUrls();
    };
  }, [loadHomeAds]);

  useEffect(() => {
    if (!selectedStore?.id) {
      return;
    }
    syncStoreBackground(selectedStore.id, isBarcodeConsumerMode);
  }, [selectedStore?.id, isBarcodeConsumerMode, syncStoreBackground]);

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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isBarcodeConsumerMode && selectedStore?.name) {
      document.title = `${selectedStore.name} — Smart Baby Assistant`;
    } else {
      document.title = 'Smart Baby Assistant — Asisten Belanja Digital Toko Bayi';
    }
  }, [isBarcodeConsumerMode, selectedStore?.name]);

  const refreshActiveStoreFromServer = useCallback(async () => {
    if (!selectedStore?.id) return;
    try {
      const res = await fetch(`/api/stores/${selectedStore.id}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.store) {
        const latest = data.store as StorePublicInfo;
        await refreshBoundStoreInfo(latest);
        setSelectedStore(latest);
        setLastBoundStoreName(latest.name);
      }
    } catch {
      // Keep local device store info if offline
    }
  }, [selectedStore?.id]);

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

  const handleBuyProduct = (product: ProductRecord) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const maxQty = Math.max(1, product.stockQty || 1);
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(maxQty, item.quantity + 1) }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setView('checkout');
  };

  const handleUpdateCartQuantity = (productId: number, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const maxQty = Math.max(1, item.product.stockQty || 1);
          const nextQty = Math.min(maxQty, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: number) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleCompleteCheckoutToRating = useCallback(() => {
    setCartItems([]);
    setCustomerOrderInfo(null);
    setView('rating');
  }, []);

  const handleResetKioskSession = () => {
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    setSelectedProducts([]);
    setCartItems([]);
    setCustomerOrderInfo(null);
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

  const handleLogoutToLogin = () => {
    setSelectedProducts([]);
    setCartItems([]);
    setCustomerOrderInfo(null);
    setInitialDevToken(null);
    setInitialOwnerAuth(null);
    setView('login');
  };

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900">
      {customBackgroundUrl ? (
        <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
          <img src={customBackgroundUrl} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px]" />
        </div>
      ) : (
        <AnimatedBabyBackground />
      )}

      {/* Top Navigation Bar (Hidden on startup login screen) */}
      {view !== 'login' && (
        <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-sky-100 shadow-[0_2px_14px_rgba(110,165,220,0.10)]">
          <div className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="text-left cursor-pointer shrink-0 min-w-0"
            >
              <span className="block font-display text-[17px] sm:text-xl font-extrabold tracking-tight text-[#16365D] whitespace-nowrap leading-tight">
                {isBarcodeConsumerMode && selectedStore?.name
                  ? selectedStore.name
                  : 'Smart Baby Assistant'}
              </span>
              {isBarcodeConsumerMode && selectedStore?.name && (
                <span className="block text-[11px] sm:text-xs font-medium text-slate-500 whitespace-nowrap">
                  Smart Baby Assistant
                </span>
              )}
            </button>

            <nav className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-semibold text-[#364D68] h-full">
              <button
                type="button"
                onClick={() => setView('landing')}
                className={`relative h-full inline-flex items-center px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'landing' ? 'text-[#153254] font-extrabold' : 'hover:text-[#153254]'
                }`}
              >
                <span>Beranda</span>
                {view === 'landing' && (
                  <ScallopedCloudWave className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCatalogIntent(null);
                  handleGuardConsumerNav('catalog');
                }}
                className={`relative h-full inline-flex items-center px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'catalog' ? 'text-[#153254] font-extrabold' : 'hover:text-[#153254]'
                }`}
              >
                <span>Katalog</span>
                {view === 'catalog' && (
                  <ScallopedCloudWave className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleGuardConsumerNav('rating')}
                className={`relative h-full inline-flex items-center px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'rating' ? 'text-[#153254] font-extrabold' : 'hover:text-[#153254]'
                }`}
              >
                <span>Penilaian</span>
                {view === 'rating' && (
                  <ScallopedCloudWave className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
                )}
              </button>
              {!isBarcodeConsumerMode && (
                <button
                  type="button"
                  onClick={() => setView('staff')}
                  className={`relative h-full inline-flex items-center px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    view === 'staff' ? 'text-[#153254] font-extrabold' : 'hover:text-[#153254]'
                  }`}
                >
                  <span>Pegawai</span>
                  {view === 'staff' && (
                    <ScallopedCloudWave className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
                  )}
                </button>
              )}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton />
              </div>

              <button
                type="button"
                onClick={() => {
                  setCatalogIntent(null);
                  handleGuardConsumerNav(view === 'catalog' ? 'rating' : 'catalog');
                }}
                className="min-h-[40px] px-3 sm:px-4 py-1.5 rounded-full bg-gradient-to-b from-[#FFE89E] via-[#FFDC7A] to-[#FFC95B] hover:brightness-[1.03] active:scale-[0.98] border border-[#F3BD52] shadow-[0_4px_12px_rgba(245,180,65,0.30),inset_0_1.5px_0_rgba(255,255,255,0.7)] text-[#1D2D44] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PastelBagHeartIcon className="w-5 h-5 shrink-0" />
                <span>{view === 'catalog' ? 'Beri Penilaian' : 'Belanja Sekarang'}</span>
              </button>

              {!isBarcodeConsumerMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setView('developer')}
                    className={`inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 py-1.5 rounded-full ${
                      view === 'developer'
                        ? 'text-[#153254] bg-sky-100'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-sky-50'
                    }`}
                    title="Akses Pengembang (Terkunci)"
                    aria-label="Akses Pengembang"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Pengembang</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogoutToLogin}
                    className="inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] text-xs font-semibold text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 py-1.5 rounded-full"
                    title="Keluar ke Menu Login"
                    aria-label="Keluar ke Menu Login"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Keluar</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile Quick Navigation Strip (Matches mockup sub-header with scalloped cloud active crest) */}
          <div className="flex md:hidden items-stretch justify-around border-t border-sky-100/80 bg-white/95 px-2 text-[13px] font-semibold text-[#2E4259]">
            <button
              type="button"
              onClick={() => setView('landing')}
              className={`relative flex-1 min-h-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                view === 'landing' ? 'text-[#132B47] font-extrabold' : 'hover:text-[#132B47]'
              }`}
            >
              <span>Beranda</span>
              {view === 'landing' && (
                <ScallopedCloudWave className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogIntent(null);
                handleGuardConsumerNav('catalog');
              }}
              className={`relative flex-1 min-h-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                view === 'catalog' ? 'text-[#132B47] font-extrabold' : 'hover:text-[#132B47]'
              }`}
            >
              <span>Katalog</span>
              {view === 'catalog' && (
                <ScallopedCloudWave className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleGuardConsumerNav('rating')}
              className={`relative flex-1 min-h-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                view === 'rating' ? 'text-[#132B47] font-extrabold' : 'hover:text-[#132B47]'
              }`}
            >
              <span>Penilaian</span>
              {view === 'rating' && (
                <ScallopedCloudWave className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
              )}
            </button>
            {!isBarcodeConsumerMode && (
              <button
                type="button"
                onClick={() => setView('staff')}
                className={`relative flex-1 min-h-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                  view === 'staff' ? 'text-[#132B47] font-extrabold' : 'hover:text-[#132B47]'
                }`}
              >
                <span>Pegawai</span>
                {view === 'staff' && (
                  <ScallopedCloudWave className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-3 pointer-events-none" />
                )}
              </button>
            )}
          </div>
        </header>
      )}

      {!isOnline && (
        <div
          role="status"
          className="relative z-20 bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900 flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            Mode Offline: Data katalog &amp; iklan lokal perangkat tetap dapat dibuka. Sambungkan
            internet untuk memakai analisis AI.
          </span>
        </div>
      )}

      <div className="relative z-10 flex-1">
        {view === 'login' && !isBarcodeConsumerMode && (
          <InitialLoginView
            isOnline={isOnline}
            lastBoundStoreName={lastBoundStoreName}
            onStoreLoginSuccess={(store, role, token) => {
              setSelectedStore(store);
              setLastBoundStoreName(store.name);
              setSelectedProducts([]);
              setCartItems([]);
              setCustomerOrderInfo(null);
              setSessionId(createSessionId());
              setAlreadyRated(false);
              if (role === 'owner' && token) {
                setInitialOwnerAuth({ store, token });
                setView('staff');
              } else {
                setInitialOwnerAuth(null);
                setView('landing');
              }
            }}
            onDeveloperLoginSuccess={(token) => {
              setInitialDevToken(token);
              setInitialOwnerAuth(null);
              setView('developer');
            }}
          />
        )}

        {isBarcodeConsumerMode && barcodeBootLoading && (
          <main className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#1D63DC] animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-700">Membuka katalog toko...</p>
          </main>
        )}

        {isBarcodeConsumerMode && !barcodeBootLoading && barcodeBootError && (
          <main className="max-w-md mx-auto px-4 py-16">
            <div className="bg-white rounded-3xl border border-red-200 p-6 text-center space-y-3 shadow-sm">
              <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
              <h1 className="font-display text-lg font-bold text-slate-900">
                Toko Tidak Dapat Dibuka
              </h1>
              <p className="text-sm text-slate-600">{barcodeBootError}</p>
            </div>
          </main>
        )}

        {view === 'landing' && (!isBarcodeConsumerMode || (!barcodeBootLoading && !barcodeBootError)) && (
          <LandingView
            selectedStore={selectedStore}
            homeAds={homeAds}
            isBarcodeConsumerMode={isBarcodeConsumerMode}
            onSelectConsumer={(intent) => {
              if (intent === 'compare' && selectedProducts.length >= 2 && selectedStore?.isSubscriptionValid) {
                setView('compare');
                return;
              }
              setCatalogIntent(intent ?? null);
              handleGuardConsumerNav('catalog');
            }}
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
            isBarcodeConsumerMode={isBarcodeConsumerMode}
            initialIntent={catalogIntent}
            onClearIntent={() => setCatalogIntent(null)}
            selectedProducts={selectedProducts}
            cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
            onToggleSelectProduct={handleToggleSelectProduct}
            onResetSelection={() => setSelectedProducts([])}
            onStartAIComparison={() => setView('compare')}
            onBuyProduct={handleBuyProduct}
            onOpenCheckout={() => setView('checkout')}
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
            onBuyProduct={handleBuyProduct}
            onOpenRating={() => setView('rating')}
          />
        )}

        {view === 'checkout' && selectedStore && selectedStore.isSubscriptionValid && (
          <CheckoutReceiptView
            store={selectedStore}
            sessionId={sessionId}
            cartItems={cartItems}
            customerInfo={customerOrderInfo}
            isPriorityOrderDefault={isBarcodeConsumerMode}
            onSaveCustomerInfo={setCustomerOrderInfo}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onAddMoreProducts={() => setView('catalog')}
            onCompleteToRating={handleCompleteCheckoutToRating}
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

        {homeAds.banners.length > 0 &&
          selectedStore &&
          selectedStore.isSubscriptionValid &&
          (view === 'catalog' || view === 'compare' || view === 'checkout' || view === 'rating') && (
            <div
              className={`w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 mt-2 ${
                view === 'catalog' && selectedProducts.length > 0 ? 'pb-28' : 'pb-8'
              }`}
            >
              <HomeAdBannerBar banners={homeAds.banners} />
            </div>
          )}

        {view === 'staff' && !isBarcodeConsumerMode && (
          <StaffPortalView
            selectedStore={selectedStore}
            initialOwnerAuth={initialOwnerAuth}
            onClearInitialOwnerAuth={() => setInitialOwnerAuth(null)}
            onBackHome={() => {
              setInitialOwnerAuth(null);
              setView('landing');
            }}
            onStoreAuthenticated={(store) => {
              setSelectedStore(store);
              setLastBoundStoreName(store.name);
              setSelectedProducts([]);
              setCartItems([]);
              setCustomerOrderInfo(null);
              setSessionId(createSessionId());
              setAlreadyRated(false);
            }}
            onAdsChanged={loadHomeAds}
            onBackgroundChanged={setCustomBackgroundUrl}
          />
        )}

        {view === 'developer' && !isBarcodeConsumerMode && (
          <DeveloperPortalView
            initialDevToken={initialDevToken}
            onBackHome={() => {
              if (selectedStore) {
                setView('landing');
              } else {
                setView('login');
              }
            }}
            onLogoutDeveloper={() => {
              setInitialDevToken(null);
              setView('login');
            }}
            onStoresChanged={async (newlyRegisteredStore) => {
              if (newlyRegisteredStore) {
                if (
                  !selectedStore ||
                  !selectedStore.isRegistered ||
                  selectedStore.id === newlyRegisteredStore.id
                ) {
                  const bound = await bindDeviceToStore(newlyRegisteredStore, {
                    seedFromServerIfEmpty: true,
                  });
                  setSelectedStore(bound);
                  setLastBoundStoreName(bound.name);
                  if (!selectedStore || selectedStore.id !== bound.id) {
                    setSelectedProducts([]);
                    setCartItems([]);
                    setCustomerOrderInfo(null);
                  }
                }
              }
              await refreshActiveStoreFromServer();
              if (!newlyRegisteredStore && (!selectedStore || !selectedStore.isRegistered)) {
                try {
                  const res = await fetch('/api/stores');
                  if (res.ok) {
                    const data = await res.json();
                    const list = (data?.stores || []) as StorePublicInfo[];
                    const active = list.find((s) => s.isRegistered && s.isSubscriptionValid);
                    if (active) {
                      const bound = await bindDeviceToStore(active, { seedFromServerIfEmpty: true });
                      setSelectedStore(bound);
                      setLastBoundStoreName(bound.name);
                    }
                  }
                } catch {
                  // ignore offline error
                }
              }
            }}
            onAdsChanged={loadHomeAds}
          />
        )}
      </div>
    </div>
  );
}
