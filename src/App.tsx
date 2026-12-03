import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Home,
  Loader2,
  Lock,
  LogOut,
  WifiOff,
} from 'lucide-react';
import { CheckoutReceiptView } from './components/CheckoutReceiptView';
import { ComparisonResultView } from './components/ComparisonResultView';
import { ConsumerCatalogView } from './components/ConsumerCatalogView';
import { DeveloperPortalView } from './components/DeveloperPortalView';
import { HomeAdBannerBar } from './components/HomeAdBannerBar';
import { InitialLoginView } from './components/InitialLoginView';
import { LandingView, type BerandaFeatureIntent } from './components/LandingView';
import {
  LoginBabyFaceIcon,
  NurseryBabyAvatar,
  PastelBagHeartIcon,
  ScallopedCloudWave,
} from './components/MockupIcons';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RatingView } from './components/RatingView';
import { StaffPortalView } from './components/StaffPortalView';
import {
  formatTrialCountdown,
  TRIAL_SESSION_DURATION_MS,
} from './components/TrialInfoBadge';
import { VideoAdInterstitialModal } from './components/VideoAdInterstitialModal';
import { AnimatedBabyBackground } from './components/AnimatedBabyBackground';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { dataRepository, normalizeStoreEntity } from './services/dataRepository';
import {
  getHomeAdsForDevice,
  revokeDeviceMediaUrls,
} from './storage/deviceStoreDb';
import { dispatchLocalStoreSync, subscribeToStoreEvents } from './utils/storeSync';
import type {
  AdVideoRecord,
  CartItem,
  CustomerOrderInfo,
  HomeAdsPayload,
  ProductRecord,
  SalesOrderRecord,
  StorePublicInfo,
} from './types';

type AppView =
  | 'login'
  | 'landing'
  | 'catalog'
  | 'compare'
  | 'checkout'
  | 'post_order_wait'
  | 'rating'
  | 'post_order_done'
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
  const [initialDevToken, setInitialDevToken] = useState<string | null>(null);
  const [initialOwnerAuth, setInitialOwnerAuth] = useState<{
    store: StorePublicInfo;
    token: string;
  } | null>(null);
  const [initialTrialAuth, setInitialTrialAuth] = useState<{
    store: StorePublicInfo;
    token: string;
  } | null>(null);
  const [isTrialMode, setIsTrialMode] = useState(false);
  const [trialExpiresAt, setTrialExpiresAt] = useState<number | null>(null);
  const [trialRemainingSec, setTrialRemainingSec] = useState<number>(
    Math.floor(TRIAL_SESSION_DURATION_MS / 1000)
  );
  const [loginNotice, setLoginNotice] = useState('');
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

  const [isPostOrderRatingFlow, setIsPostOrderRatingFlow] = useState(false);
  const [postOrderWaitSec, setPostOrderWaitSec] = useState(5);
  const [postOrderDoneSec, setPostOrderDoneSec] = useState(4);
  const [adInterstitial, setAdInterstitial] = useState<{
    open: boolean;
    videos: AdVideoRecord[];
    skipDelaySeconds: 5 | 10;
    contextLabel: string;
    mode: 'consumer_entry' | 'submit_order';
    pendingTarget?: 'catalog' | 'compare';
    pendingIntent?: BerandaFeatureIntent | null;
  } | null>(null);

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
        const localBg = await dataRepository.getCustomBackground(storeId);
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
          const store = normalizeStoreEntity(data.store as StorePublicInfo);
          if (store.isTrial) {
            throw new Error('Fitur barcode Orderan Prioritas terkunci pada mode Trial Account.');
          }
          if (!cancelled) {
            setSelectedStore(store);
          }

          // Cache products locally too so consumer gets smooth browsing even if signal flickers
          try {
            const prodRes = await fetch(`/api/products?storeId=${store.id}`);
            if (prodRes.ok) {
              const prodData = await prodRes.json();
              if (Array.isArray(prodData.products)) {
                await dataRepository.bindActiveStore(store, { seedFromServerIfEmpty: false });
                await dataRepository.syncProductsSnapshot(
                  store.id,
                  prodData.products as ProductRecord[]
                );
              }
            }
          } catch {
            // Keep working with whatever is cached or live fetch
          }

          await syncStoreBackground(store.id, true);
        } catch (err: any) {
          if (!cancelled) {
            // Offline fallback if same store was previously cached on this device
            const meta = await dataRepository.getDeviceMeta().catch(() => null);
            if (meta?.storeInfo && meta.storeInfo.id === barcodeStoreId) {
              setSelectedStore(normalizeStoreEntity(meta.storeInfo));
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
      const meta = await dataRepository.getDeviceMeta().catch(() => null);
      if (cancelled) return;
      if (meta?.storeInfo) {
        if (meta.storeInfo.isTrial) {
          await dataRepository.clearTrialSession(meta.storeInfo.id).catch(() => {});
          return;
        }
        let resolvedStore = normalizeStoreEntity(meta.storeInfo);
        try {
          const res = await fetch(`/api/stores/${meta.storeInfo.id}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.store) {
              resolvedStore = normalizeStoreEntity(data.store as StorePublicInfo);
              await dataRepository.refreshActiveStore(resolvedStore);
            }
          }
        } catch {
          // keep local device store info if offline
        }
        if (cancelled) return;
        if (resolvedStore.isRegistered) {
          const bg = await dataRepository.getCustomBackground(resolvedStore.id).catch(() => '');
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
        preferServer: isOnline,
      });
      setHomeAds(payload);
    } catch {
      setHomeAds(EMPTY_HOME_ADS);
    }
  }, [selectedStore, isOnline]);

  useEffect(() => {
    loadHomeAds();
    return () => {
      revokeDeviceMediaUrls();
    };
  }, [loadHomeAds]);

  const activeVideoAds = useMemo(
    () =>
      [...homeAds.topVideos, ...homeAds.bottomVideos].sort(
        (a, b) => a.slotNumber - b.slotNumber
      ),
    [homeAds.topVideos, homeAds.bottomVideos]
  );

  useEffect(() => {
    if (!selectedStore?.id) {
      return;
    }
    syncStoreBackground(selectedStore.id, isBarcodeConsumerMode);
  }, [selectedStore?.id, isBarcodeConsumerMode, syncStoreBackground]);

  // Log consumer session start in device repository
  useEffect(() => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) return;
    dataRepository.logActivity(selectedStore.id, sessionId, 'app_session_start', null, {}).catch(() => {});
  }, [selectedStore, sessionId]);

  useEffect(() => {
    if (!selectedStore) {
      setAlreadyRated(false);
      return;
    }
    dataRepository
      .hasSessionRatedApp(selectedStore.id, sessionId)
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
        const latest = normalizeStoreEntity(data.store as StorePublicInfo);
        await dataRepository.refreshActiveStore(latest);
        setSelectedStore(latest);
      }
    } catch {
      // Keep local device store info if offline
    }
  }, [selectedStore?.id]);

  // Multi-device live SSE sync per active store_id
  useEffect(() => {
    const storeId = selectedStore?.id;
    if (!storeId) return;

    const unsubscribe = subscribeToStoreEvents(storeId, (ev) => {
      dispatchLocalStoreSync(ev.topic, ev.storeId, ev.detail);
      if (ev.topic === 'ads') {
        void loadHomeAds();
      } else if (ev.topic === 'background') {
        void syncStoreBackground(storeId, true);
      } else if (ev.topic === 'store') {
        void refreshActiveStoreFromServer();
      } else if (ev.topic === 'products') {
        void dataRepository.listProducts(storeId, { preferServer: true }).catch(() => {});
      }
    });

    return unsubscribe;
  }, [selectedStore?.id, loadHomeAds, syncStoreBackground, refreshActiveStoreFromServer]);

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
    setIsPostOrderRatingFlow(false);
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

  const handleResetKioskSession = useCallback(() => {
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    setSelectedProducts([]);
    setCartItems([]);
    setCustomerOrderInfo(null);
    setAlreadyRated(false);
    setIsPostOrderRatingFlow(false);
    setView('landing');
  }, []);

  const handleOrderSubmitted = useCallback(
    (order: SalesOrderRecord) => {
      setCartItems([]);
      setCustomerOrderInfo(null);
      setIsPostOrderRatingFlow(true);
      if (alreadyRated) {
        setSessionId(createSessionId());
        setAlreadyRated(false);
      }
      if (selectedStore?.id) {
        dispatchLocalStoreSync('orders', selectedStore.id, order.receiptNumber);
      }
      if (activeVideoAds.length > 0) {
        setAdInterstitial({
          open: true,
          videos: activeVideoAds,
          skipDelaySeconds: 10,
          contextLabel: 'Iklan Setelah Submit Order · Terima kasih sudah berbelanja',
          mode: 'submit_order',
        });
      } else {
        setPostOrderWaitSec(5);
        setView('post_order_wait');
      }
    },
    [activeVideoAds, alreadyRated, selectedStore?.id]
  );

  const openConsumerMenuWithAd = useCallback(
    (target: 'catalog' | 'compare', intent?: BerandaFeatureIntent | null) => {
      if (!selectedStore || !selectedStore.isSubscriptionValid) {
        setView('landing');
        return;
      }
      setIsPostOrderRatingFlow(false);
      const isEnteringConsumerFromOutside =
        view !== 'catalog' && view !== 'compare' && view !== 'checkout';

      if (isEnteringConsumerFromOutside && activeVideoAds.length > 0) {
        setAdInterstitial({
          open: true,
          videos: activeVideoAds,
          skipDelaySeconds: 5,
          contextLabel: 'Iklan Pembuka Menu Konsumen',
          mode: 'consumer_entry',
          pendingTarget: target,
          pendingIntent: intent ?? null,
        });
        return;
      }

      setCatalogIntent(intent ?? null);
      setView(target);
    },
    [activeVideoAds, selectedStore, view]
  );

  const handleAdInterstitialComplete = useCallback(() => {
    const current = adInterstitial;
    setAdInterstitial(null);
    if (!current) return;

    if (current.mode === 'consumer_entry') {
      setCatalogIntent(current.pendingIntent ?? null);
      setView(current.pendingTarget || 'catalog');
    } else if (current.mode === 'submit_order') {
      setPostOrderWaitSec(5);
      setView('post_order_wait');
    }
  }, [adInterstitial]);

  // 5-second countdown (5 -> 1) on Waiting Screen before auto-opening Rating page
  useEffect(() => {
    if (view !== 'post_order_wait') return;
    const timer = window.setInterval(() => {
      setPostOrderWaitSec((prev) => {
        if (prev <= 1) {
          setView('rating');
          return 1;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view]);

  // Auto-return to Beranda after displaying cashier info confirmation
  useEffect(() => {
    if (view !== 'post_order_done') return;
    const timer = window.setInterval(() => {
      setPostOrderDoneSec((prev) => {
        if (prev <= 1) {
          handleResetKioskSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, handleResetKioskSession]);

  const handleGuardConsumerNav = (targetView: 'catalog' | 'rating') => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    if (targetView === 'catalog') {
      openConsumerMenuWithAd('catalog', null);
      return;
    }
    setIsPostOrderRatingFlow(false);
    setView(targetView);
  };

  const handleEndTrialSession = useCallback(
    async (noticeMsg: string) => {
      const trialStoreId = selectedStore?.isTrial ? selectedStore.id : undefined;
      setIsTrialMode(false);
      setTrialExpiresAt(null);
      setTrialRemainingSec(Math.floor(TRIAL_SESSION_DURATION_MS / 1000));
      setSelectedStore(null);
      setSelectedProducts([]);
      setCartItems([]);
      setCustomerOrderInfo(null);
      setInitialDevToken(null);
      setInitialOwnerAuth(null);
      setInitialTrialAuth(null);
      setCustomBackgroundUrl('');
      setHomeAds(EMPTY_HOME_ADS);
      if (noticeMsg) {
        setLoginNotice(noticeMsg);
      }
      setView('login');
      await dataRepository.clearTrialSession(trialStoreId).catch(() => {});
    },
    [selectedStore]
  );

  // Automatic 15-minute Trial Account countdown & session expiration cleanup
  useEffect(() => {
    if (!isTrialMode || !trialExpiresAt) return;
    const tick = () => {
      const remaining = Math.ceil((trialExpiresAt - Date.now()) / 1000);
      if (remaining <= 0) {
        void handleEndTrialSession(
          'Waktu sesi Trial Account (15 menit) telah berakhir. Data sesi trial dibersihkan, silakan masuk kembali.'
        );
        return;
      }
      setTrialRemainingSec(remaining);
    };
    tick();
    const timerId = window.setInterval(tick, 1000);
    return () => window.clearInterval(timerId);
  }, [isTrialMode, trialExpiresAt, handleEndTrialSession]);

  // Ensure Developer view can never be accessed while Trial Mode is active
  useEffect(() => {
    if (isTrialMode && view === 'developer') {
      setView('landing');
    }
  }, [isTrialMode, view]);

  const handleLogoutToLogin = () => {
    if (isTrialMode) {
      void handleEndTrialSession('');
      return;
    }
    setSelectedProducts([]);
    setCartItems([]);
    setCustomerOrderInfo(null);
    setInitialDevToken(null);
    setInitialOwnerAuth(null);
    setInitialTrialAuth(null);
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
        <header className="sticky top-0 z-30 bg-gradient-to-r from-[#DCEEFF]/95 via-[#EAF5FF]/95 to-[#E1F1FF]/95 backdrop-blur-md border-b border-[#CBE4FA] shadow-[0_2px_14px_rgba(110,165,220,0.12)]">
          <div className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => {
                setIsPostOrderRatingFlow(false);
                setView('landing');
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer shrink-0 min-w-0"
            >
              <LoginBabyFaceIcon className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 drop-shadow-xs" />
              <div className="min-w-0">
                <span className="block font-display text-[16px] sm:text-xl font-extrabold tracking-tight text-[#16365D] whitespace-nowrap leading-tight">
                  {isBarcodeConsumerMode && selectedStore?.name
                    ? selectedStore.name
                    : 'Smart Baby Assistant'}
                </span>
                {isBarcodeConsumerMode && selectedStore?.name && (
                  <span className="block text-[11px] sm:text-xs font-medium text-slate-500 whitespace-nowrap">
                    Smart Baby Assistant
                  </span>
                )}
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-semibold text-[#364D68] h-full">
              <button
                type="button"
                onClick={() => {
                  setIsPostOrderRatingFlow(false);
                  setView('landing');
                }}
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
                  onClick={() => {
                    setIsPostOrderRatingFlow(false);
                    setView('staff');
                  }}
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
              {isTrialMode && (
                <div
                  role="timer"
                  aria-live="off"
                  title="Sisa waktu sesi Trial Account"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#EDF4FF] border border-[#BBD6FA] text-[#153254] text-xs font-mono font-bold tabular-nums shrink-0"
                >
                  <Clock className="w-3.5 h-3.5 text-[#1D63DC]" />
                  <span>Trial {formatTrialCountdown(trialRemainingSec)}</span>
                </div>
              )}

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
                  {!isTrialMode && (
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
                  )}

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

          {isTrialMode && (
            <div className="sm:hidden flex items-center justify-center gap-1.5 px-3 py-1 bg-[#EDF4FF]/95 border-t border-[#CBE4FA] text-[11px] font-bold text-[#153254]">
              <Clock className="w-3 h-3 text-[#1D63DC]" />
              <span>Mode Trial Account · Sisa Waktu:</span>
              <span className="font-mono tabular-nums text-[#1D63DC]">
                {formatTrialCountdown(trialRemainingSec)}
              </span>
            </div>
          )}

          {/* Mobile Quick Navigation Strip (Matches mockup sub-header with scalloped cloud active crest) */}
          <div className="flex md:hidden items-stretch justify-around border-t border-sky-100/80 bg-white/95 px-2 text-[13px] font-semibold text-[#2E4259]">
            <button
              type="button"
              onClick={() => {
                setIsPostOrderRatingFlow(false);
                setView('landing');
              }}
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
                onClick={() => {
                  setIsPostOrderRatingFlow(false);
                  setView('staff');
                }}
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
            sessionNotice={loginNotice}
            onClearSessionNotice={() => setLoginNotice('')}
            onStoreLoginSuccess={(store, role, token) => {
              const normalizedStore = normalizeStoreEntity(store);
              setSelectedStore(normalizedStore);
              setSelectedProducts([]);
              setCartItems([]);
              setCustomerOrderInfo(null);
              setSessionId(createSessionId());
              setAlreadyRated(false);
              setLoginNotice('');
              if (role === 'trial' || normalizedStore.isTrial) {
                setIsTrialMode(true);
                setTrialExpiresAt(Date.now() + TRIAL_SESSION_DURATION_MS);
                setTrialRemainingSec(Math.ceil(TRIAL_SESSION_DURATION_MS / 1000));
                setInitialDevToken(null);
                setInitialOwnerAuth(null);
                setInitialTrialAuth({
                  store: normalizedStore,
                  token: token || 'trial-token',
                });
                setView('staff');
              } else if (role === 'owner' && token) {
                setIsTrialMode(false);
                setTrialExpiresAt(null);
                setInitialTrialAuth(null);
                setInitialOwnerAuth({ store: normalizedStore, token });
                setView('staff');
              } else {
                setIsTrialMode(false);
                setTrialExpiresAt(null);
                setInitialTrialAuth(null);
                setInitialOwnerAuth(null);
                setView('landing');
              }
            }}
            onDeveloperLoginSuccess={(token) => {
              setIsTrialMode(false);
              setTrialExpiresAt(null);
              setInitialTrialAuth(null);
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
            isTrialMode={isTrialMode}
            onSelectConsumer={(intent) => {
              if (intent === 'compare' && selectedProducts.length >= 2 && selectedStore?.isSubscriptionValid) {
                openConsumerMenuWithAd('compare', null);
                return;
              }
              openConsumerMenuWithAd('catalog', intent ?? null);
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
            isTrialMode={isTrialMode}
            initialIntent={catalogIntent}
            onClearIntent={() => setCatalogIntent(null)}
            selectedProducts={selectedProducts}
            cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
            onToggleSelectProduct={handleToggleSelectProduct}
            onResetSelection={() => setSelectedProducts([])}
            onStartAIComparison={() => setView('compare')}
            onBuyProduct={handleBuyProduct}
            onOpenCheckout={() => setView('checkout')}
            onOpenRating={() => {
              setIsPostOrderRatingFlow(false);
              setView('rating');
            }}
            onBackHome={() => setView('landing')}
          />
        )}

        {view === 'compare' && selectedStore && selectedStore.isSubscriptionValid && (
          <ComparisonResultView
            store={selectedStore}
            sessionId={sessionId}
            isTrialMode={isTrialMode}
            selectedProducts={selectedProducts}
            onBackToCatalog={() => setView('catalog')}
            onRemoveProduct={handleToggleSelectProduct}
            onBuyProduct={handleBuyProduct}
            onOpenRating={() => {
              setIsPostOrderRatingFlow(false);
              setView('rating');
            }}
          />
        )}

        {view === 'checkout' && selectedStore && selectedStore.isSubscriptionValid && (
          <CheckoutReceiptView
            store={selectedStore}
            sessionId={sessionId}
            cartItems={cartItems}
            customerInfo={customerOrderInfo}
            isPriorityOrderDefault={isBarcodeConsumerMode && !isTrialMode}
            isTrialMode={isTrialMode}
            onSaveCustomerInfo={setCustomerOrderInfo}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onAddMoreProducts={() => setView('catalog')}
            onOrderSubmitted={handleOrderSubmitted}
          />
        )}

        {view === 'post_order_wait' && selectedStore && (
          <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
            <section className="rounded-[34px] bg-white/95 border-2 border-[#CBE4FA] p-3 shadow-[0_16px_42px_rgba(120,170,220,0.22)]">
              <div className="rounded-[26px] border-2 border-dashed border-[#B7D7F2] bg-gradient-to-b from-[#F4FAFF] via-white to-[#FFF7F3] px-6 py-10 sm:px-10 sm:py-12 text-center space-y-6">
                <NurseryBabyAvatar className="w-20 h-20 mx-auto drop-shadow-xs" />

                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Orderan Berhasil Dikirim ke {selectedStore.name}
                  </p>
                  <h1
                    className="font-display text-xl sm:text-2xl font-extrabold text-[#16365D] leading-snug max-w-lg mx-auto"
                    style={{ textWrap: 'balance' }}
                  >
                    Sambil menunggu orderan kamu di siapkan, bantu rating aplikasi ini yuk.
                  </h1>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <div
                    role="timer"
                    aria-live="polite"
                    className="w-24 h-24 rounded-full bg-gradient-to-b from-[#FFE89E] via-[#FFDC7A] to-[#FFC95B] border-2 border-[#F3BD52] shadow-[0_10px_24px_rgba(245,180,65,0.32)] flex items-center justify-center"
                  >
                    <span className="font-display text-4xl font-black text-[#1D2D44] tabular-nums">
                      {postOrderWaitSec}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-500">
                    Menuju halaman rating dalam {postOrderWaitSec} detik...
                  </p>
                </div>
              </div>
            </section>
          </main>
        )}

        {view === 'rating' && selectedStore && selectedStore.isSubscriptionValid && (
          <RatingView
            storeId={selectedStore.id}
            storeName={selectedStore.name}
            sessionId={sessionId}
            alreadyRated={alreadyRated}
            isTrialMode={isTrialMode}
            isPostOrderFlow={isPostOrderRatingFlow}
            onRatedSuccess={() => {
              setAlreadyRated(true);
              dispatchLocalStoreSync('ratings', selectedStore.id);
            }}
            onPostOrderComplete={() => {
              setIsPostOrderRatingFlow(false);
              setPostOrderDoneSec(4);
              setView('post_order_done');
            }}
            onBackToCatalog={() => {
              setIsPostOrderRatingFlow(false);
              setView('catalog');
            }}
            onResetKioskSession={handleResetKioskSession}
          />
        )}

        {view === 'post_order_done' && selectedStore && (
          <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
            <section className="rounded-[34px] bg-white/95 border-2 border-[#BFE4D3] p-3 shadow-[0_16px_42px_rgba(64,155,120,0.18)]">
              <div className="rounded-[26px] border-2 border-dashed border-[#A7DEC3] bg-gradient-to-b from-[#F2FCF7] via-white to-[#F7FBFF] px-6 py-10 sm:px-10 sm:py-12 text-center space-y-6">
                <div className="w-20 h-20 rounded-full bg-gradient-to-b from-[#DDF8EB] to-[#C2F0DA] border-2 border-[#98DFBE] flex items-center justify-center mx-auto shadow-xs">
                  <CheckCircle2 className="w-10 h-10 text-emerald-700" />
                </div>

                <div className="space-y-3">
                  <h1
                    className="font-display text-2xl sm:text-3xl font-extrabold text-[#16365D] leading-snug max-w-lg mx-auto"
                    style={{ textWrap: 'balance' }}
                  >
                    Jika orderan sudah siap, nanti akan di infokan oleh kasir.
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
                    Terima kasih atas penilaian Anda · Kembali ke Beranda dalam {postOrderDoneSec} detik
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleResetKioskSession}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-gradient-to-b from-[#5FA0F3] to-[#2F78E6] hover:brightness-[1.03] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(47,120,230,0.28)]"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Kembali ke Beranda</span>
                </button>
              </div>
            </section>
          </main>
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
            isTrialMode={isTrialMode}
            initialOwnerAuth={initialOwnerAuth}
            initialTrialAuth={initialTrialAuth}
            onClearInitialOwnerAuth={() => {
              setInitialOwnerAuth(null);
              setInitialTrialAuth(null);
            }}
            onBackHome={() => {
              setInitialOwnerAuth(null);
              setView('landing');
            }}
            onStoreAuthenticated={(store) => {
              setSelectedStore(store);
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

        {view === 'developer' && !isBarcodeConsumerMode && !isTrialMode && (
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
                  const bound = await dataRepository.bindActiveStore(newlyRegisteredStore, {
                    seedFromServerIfEmpty: true,
                  });
                  setSelectedStore(bound);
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
                      const bound = await dataRepository.bindActiveStore(active, { seedFromServerIfEmpty: true });
                      setSelectedStore(bound);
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

      {adInterstitial?.open && (
        <VideoAdInterstitialModal
          open={adInterstitial.open}
          videos={adInterstitial.videos}
          skipDelaySeconds={adInterstitial.skipDelaySeconds}
          contextLabel={adInterstitial.contextLabel}
          onComplete={handleAdInterstitialComplete}
        />
      )}
    </div>
  );
}
