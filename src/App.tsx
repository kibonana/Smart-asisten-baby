import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Home,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Sparkles,
  Star,
  UserCog,
  WifiOff,
} from 'lucide-react';
import { AppUpdateModal } from './components/AppUpdateModal';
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
} from './components/MockupIcons';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RatingView } from './components/RatingView';
import { SalesPortalView } from './components/SalesPortalView';
import { StaffPortalView } from './components/StaffPortalView';
import {
  formatTrialCountdown,
  TRIAL_SESSION_DURATION_MS,
} from './components/TrialInfoBadge';
import { VideoAdInterstitialModal } from './components/VideoAdInterstitialModal';
import { RewardedAiVideoModal } from './components/RewardedAiVideoModal';
import { AnimatedBabyBackground } from './components/AnimatedBabyBackground';
import {
  CURRENT_APP_VERSION,
  CURRENT_APP_VERSION_CODE,
} from './config/appVersion';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { safeParseJsonResponse } from './services/apiClient';
import { dataRepository, normalizeStoreEntity } from './services/dataRepository';
import { isFirebaseConfigured } from './services/firebase';
import {
  buildFairRandomVideoPlaylist,
  interleaveAdsFairlyByBrand,
  recordVideoAdImpression,
  resolveRecordBrandKey,
} from './utils/adBrandUtils';
import {
  fetchAppVersionInfoFromFirestore,
  fetchStoreFromFirestore,
  fetchStoreProductsFromFirestore,
  isSafeApkDownloadUrl,
  isTrialStore,
  listStoresFromFirestore,
  subscribeDeveloperAdsInFirestore,
  subscribeStoreAdsInFirestore,
  subscribeStoreInFirestore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
  type AppVersionInfoDoc,
} from './services/firestoreSync';
import {
  clearDeviceCustomBackground,
  getHomeAdsForDevice,
  revokeDeviceMediaUrls,
  saveDeviceCustomBackground,
} from './storage/deviceStoreDb';
import { dispatchLocalStoreSync, subscribeToStoreEvents } from './utils/storeSync';
import { useI18n } from './i18n/I18nContext';
import type { AppLanguage } from './i18n/types';
import type {
  AdVideoRecord,
  CartItem,
  CustomerOrderInfo,
  HomeAdsPayload,
  ProductRecord,
  SalesAccountRecord,
  SalesOrderRecord,
  StorePublicInfo,
} from './types';

const APP_COPY: Record<
  AppLanguage,
  {
    pageTitleSuffix: string;
    pageTitleDefault: string;
    barcodeNotFound: string;
    barcodeTrialLocked: string;
    barcodeBootFail: string;
    trialTimeRemainingTitle: string;
    trialBadgePrefix: string;
    shopBtnShort: string;
    shopBtnRest: string;
    ratingBtnShort: string;
    ratingBtnRest: string;
    devTooltip: string;
    devAria: string;
    devLabel: string;
    logoutTooltip: string;
    logoutLabel: string;
    trialMobilePrefix: string;
    offlineBanner: string;
    loadingCatalog: string;
    storeCannotOpen: string;
    postOrderSentPrefix: string;
    postOrderPrompt: string;
    redirectingRating: string;
    postOrderReadyTitle: string;
    postOrderThanks: string;
    backHomeBtn: string;
    navAria: string;
    navHome: string;
    navCatalog: string;
    navAiSearch: string;
    navRating: string;
    navStaff: string;
    adAfterOrder: string;
    adConsumerEntry: string;
    adCheckoutEntry: string;
    trialExpiredNotice: string;
  }
> = {
  id: {
    pageTitleSuffix: 'Smart Baby Assistant',
    pageTitleDefault: 'Smart Baby Assistant — Asisten Belanja Digital Toko Bayi',
    barcodeNotFound: 'Toko dari barcode ini tidak ditemukan.',
    barcodeTrialLocked: 'Fitur barcode Orderan Prioritas terkunci pada mode Trial Account.',
    barcodeBootFail: 'Gagal memuat toko dari barcode. Periksa koneksi internet Anda.',
    trialTimeRemainingTitle: 'Sisa waktu sesi Trial Account',
    trialBadgePrefix: 'Trial',
    shopBtnShort: 'Belanja',
    shopBtnRest: 'Sekarang',
    ratingBtnShort: 'Penilaian',
    ratingBtnRest: 'Toko',
    devTooltip: 'Akses Pengembang (Terkunci)',
    devAria: 'Akses Pengembang',
    devLabel: 'Pengembang',
    logoutTooltip: 'Keluar ke Menu Login',
    logoutLabel: 'Keluar',
    trialMobilePrefix: 'Mode Trial Account · Sisa Waktu:',
    offlineBanner:
      'Mode Offline: Data katalog & iklan lokal perangkat tetap dapat dibuka. Sambungkan internet untuk memakai analisis AI.',
    loadingCatalog: 'Membuka katalog toko...',
    storeCannotOpen: 'Toko Tidak Dapat Dibuka',
    postOrderSentPrefix: 'Orderan Berhasil Dikirim ke',
    postOrderPrompt: 'Sambil menunggu orderan kamu di siapkan, bantu rating aplikasi ini yuk.',
    redirectingRating: 'Menuju halaman rating dalam {{sec}} detik...',
    postOrderReadyTitle: 'Jika orderan sudah siap, nanti akan di infokan oleh kasir.',
    postOrderThanks: 'Terima kasih atas penilaian Anda · Kembali ke Beranda dalam {{sec}} detik',
    backHomeBtn: 'Kembali ke Beranda',
    navAria: 'Navigasi Utama',
    navHome: 'Beranda',
    navCatalog: 'Katalog',
    navAiSearch: 'Pencarian AI',
    navRating: 'Penilaian',
    navStaff: 'Pegawai',
    adAfterOrder: 'Iklan Setelah Submit Order · Terima kasih sudah berbelanja',
    adConsumerEntry: 'Iklan Pembuka Menu Konsumen',
    adCheckoutEntry: 'Iklan Sponsor · Rincian Orderan',
    trialExpiredNotice:
      'Waktu sesi Trial Account (30 menit) telah berakhir. Data sesi trial dibersihkan, silakan masuk kembali.',
  },
  zh: {
    pageTitleSuffix: 'Smart Baby Assistant',
    pageTitleDefault: 'Smart Baby Assistant — 母婴店智能导购助手',
    barcodeNotFound: '未找到该二维码对应的门店。',
    barcodeTrialLocked: '试用账号模式下已锁定优先订单二维码功能。',
    barcodeBootFail: '加载二维码门店失败，请检查网络连接。',
    trialTimeRemainingTitle: '试用账号剩余时间',
    trialBadgePrefix: '试用',
    shopBtnShort: '去购物',
    shopBtnRest: '',
    ratingBtnShort: '评分',
    ratingBtnRest: '',
    devTooltip: '开发者入口（已锁定）',
    devAria: '开发者入口',
    devLabel: '开发者',
    logoutTooltip: '退出返回登录页',
    logoutLabel: '退出',
    trialMobilePrefix: '试用模式 · 剩余时间：',
    offlineBanner: '离线模式：仍可查看本地目录与广告。连接网络后即可使用 AI 智能分析。',
    loadingCatalog: '正在打开门店目录...',
    storeCannotOpen: '无法打开门店',
    postOrderSentPrefix: '订单已成功发送至',
    postOrderPrompt: '店员正在准备您的订单，等待期间请为本应用评个分吧。',
    redirectingRating: '{{sec}} 秒后跳转至评分页面...',
    postOrderReadyTitle: '订单准备好后，收银员会第一时间通知您。',
    postOrderThanks: '感谢您的评价 · {{sec}} 秒后返回首页',
    backHomeBtn: '返回首页',
    navAria: '主导航',
    navHome: '首页',
    navCatalog: '目录',
    navAiSearch: 'AI 搜索',
    navRating: '评分',
    navStaff: '店员',
    adAfterOrder: '提交订单后广告 · 感谢您的惠顾',
    adConsumerEntry: '顾客菜单开场广告',
    adCheckoutEntry: '赞助广告 · 订单详情',
    trialExpiredNotice: '试用账号（30 分钟）已到期。试用数据已清理，请重新登录。',
  },
  en: {
    pageTitleSuffix: 'Smart Baby Assistant',
    pageTitleDefault: 'Smart Baby Assistant — Digital Baby Store Shopping Assistant',
    barcodeNotFound: 'Store from this QR code was not found.',
    barcodeTrialLocked: 'Priority Order QR feature is locked in Trial Account mode.',
    barcodeBootFail: 'Failed to load store from QR code. Check your internet connection.',
    trialTimeRemainingTitle: 'Trial Account remaining time',
    trialBadgePrefix: 'Trial',
    shopBtnShort: 'Shop',
    shopBtnRest: 'Now',
    ratingBtnShort: 'Store',
    ratingBtnRest: 'Rating',
    devTooltip: 'Developer Access (Locked)',
    devAria: 'Developer Access',
    devLabel: 'Developer',
    logoutTooltip: 'Sign Out to Login',
    logoutLabel: 'Sign Out',
    trialMobilePrefix: 'Trial Account Mode · Time Left:',
    offlineBanner:
      'Offline Mode: Local catalog & device ads remain accessible. Connect to the internet to use AI analysis.',
    loadingCatalog: 'Opening store catalog...',
    storeCannotOpen: 'Unable to Open Store',
    postOrderSentPrefix: 'Order Successfully Sent to',
    postOrderPrompt:
      'While your order is being prepared, please take a moment to rate this app.',
    redirectingRating: 'Opening rating page in {{sec}} seconds...',
    postOrderReadyTitle: 'Once your order is ready, our cashier will notify you.',
    postOrderThanks: 'Thank you for your rating · Returning Home in {{sec}} seconds',
    backHomeBtn: 'Back to Home',
    navAria: 'Main Navigation',
    navHome: 'Home',
    navCatalog: 'Catalog',
    navAiSearch: 'AI Search',
    navRating: 'Rating',
    navStaff: 'Staff',
    adAfterOrder: 'Post-Order Ad · Thank you for shopping with us',
    adConsumerEntry: 'Consumer Menu Opening Ad',
    adCheckoutEntry: 'Sponsored Ad · Order Summary',
    trialExpiredNotice:
      'Trial Account session (30 minutes) has expired. Trial data has been cleared, please sign in again.',
  },
  pt: {
    pageTitleSuffix: 'Smart Baby Assistant',
    pageTitleDefault: 'Smart Baby Assistant — Assistente Digital de Loja de Bebês',
    barcodeNotFound: 'Loja deste código QR não encontrada.',
    barcodeTrialLocked: 'O recurso de código QR Pedido Prioritário está bloqueado no modo Trial.',
    barcodeBootFail: 'Falha ao carregar loja do código QR. Verifique sua internet.',
    trialTimeRemainingTitle: 'Tempo restante da conta Trial',
    trialBadgePrefix: 'Trial',
    shopBtnShort: 'Comprar',
    shopBtnRest: 'Agora',
    ratingBtnShort: 'Avaliação',
    ratingBtnRest: '',
    devTooltip: 'Acesso do Desenvolvedor (Bloqueado)',
    devAria: 'Acesso do Desenvolvedor',
    devLabel: 'Desenvolvedor',
    logoutTooltip: 'Sair para o Login',
    logoutLabel: 'Sair',
    trialMobilePrefix: 'Modo Conta Trial · Tempo Restante:',
    offlineBanner:
      'Modo Offline: Catálogo local e anúncios continuam acessíveis. Conecte-se à internet para usar a análise IA.',
    loadingCatalog: 'Abrindo catálogo da loja...',
    storeCannotOpen: 'Não Foi Possível Abrir a Loja',
    postOrderSentPrefix: 'Pedido Enviado com Sucesso para',
    postOrderPrompt:
      'Enquanto seu pedido está sendo preparado, ajude-nos avaliando este aplicativo.',
    redirectingRating: 'Indo para a avaliação em {{sec}} segundos...',
    postOrderReadyTitle: 'Assim que o pedido estiver pronto, o caixa avisará você.',
    postOrderThanks: 'Obrigado pela avaliação · Voltando ao Início em {{sec}} segundos',
    backHomeBtn: 'Voltar ao Início',
    navAria: 'Navegação Principal',
    navHome: 'Início',
    navCatalog: 'Catálogo',
    navAiSearch: 'Busca IA',
    navRating: 'Avaliar',
    navStaff: 'Equipe',
    adAfterOrder: 'Anúncio Pós-Pedido · Obrigado por comprar conosco',
    adConsumerEntry: 'Anúncio de Abertura ao Consumidor',
    adCheckoutEntry: 'Anúncio Patrocinado · Resumo do Pedido',
    trialExpiredNotice:
      'A sessão Trial (30 minutos) expirou. Os dados de teste foram limpos; entre novamente.',
  },
  ms: {
    pageTitleSuffix: 'Smart Baby Assistant',
    pageTitleDefault: 'Smart Baby Assistant — Pembantu Beli-Belah Digital Kedai Bayi',
    barcodeNotFound: 'Kedai daripada kod QR ini tidak ditemui.',
    barcodeTrialLocked: 'Ciri kod QR Pesanan Keutamaan dikunci dalam mod Akaun Percubaan.',
    barcodeBootFail: 'Gagal memuatkan kedai daripada kod QR. Semak sambungan internet anda.',
    trialTimeRemainingTitle: 'Baki masa sesi Akaun Percubaan',
    trialBadgePrefix: 'Percubaan',
    shopBtnShort: 'Beli',
    shopBtnRest: 'Sekarang',
    ratingBtnShort: 'Penilaian',
    ratingBtnRest: 'Kedai',
    devTooltip: 'Akses Pembangun (Dikunci)',
    devAria: 'Akses Pembangun',
    devLabel: 'Pembangun',
    logoutTooltip: 'Keluar ke Log Masuk',
    logoutLabel: 'Keluar',
    trialMobilePrefix: 'Mod Akaun Percubaan · Baki Masa:',
    offlineBanner:
      'Mod Luar Talian: Katalog & iklan peranti masih boleh dibuka. Sambung ke internet untuk analisis AI.',
    loadingCatalog: 'Membuka katalog kedai...',
    storeCannotOpen: 'Kedai Tidak Dapat Dibuka',
    postOrderSentPrefix: 'Pesanan Berjaya Dihantar ke',
    postOrderPrompt:
      'Sementara pesanan anda disediakan, bantu beri penilaian untuk aplikasi ini.',
    redirectingRating: 'Ke halaman penilaian dalam {{sec}} saat...',
    postOrderReadyTitle: 'Jika pesanan sudah siap, juruwang akan maklumkan kepada anda.',
    postOrderThanks: 'Terima kasih atas penilaian anda · Kembali ke Utama dalam {{sec}} saat',
    backHomeBtn: 'Kembali ke Utama',
    navAria: 'Navigasi Utama',
    navHome: 'Utama',
    navCatalog: 'Katalog',
    navAiSearch: 'Carian AI',
    navRating: 'Penilaian',
    navStaff: 'Kakitangan',
    adAfterOrder: 'Iklan Selepas Pesanan · Terima kasih kerana membeli-belah',
    adConsumerEntry: 'Iklan Pembukaan Menu Pengguna',
    adCheckoutEntry: 'Iklan Tajaan · Ringkasan Pesanan',
    trialExpiredNotice:
      'Sesi Akaun Percubaan (30 minit) telah tamat. Data percubaan dibersihkan, sila log masuk semula.',
  },
};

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
  | 'sales'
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
  const { language, tr } = useI18n();
  const copy = APP_COPY[language] || APP_COPY.id;
  const copyRef = useRef(copy);
  copyRef.current = copy;
  const trRef = useRef(tr);
  trRef.current = tr;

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
  const [loggedInSales, setLoggedInSales] = useState<SalesAccountRecord | null>(null);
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
    mode: 'consumer_entry' | 'checkout_entry';
    pendingTarget?: 'catalog' | 'compare';
    pendingIntent?: BerandaFeatureIntent | null;
  } | null>(null);
  const adInterstitialRef = useRef(adInterstitial);
  adInterstitialRef.current = adInterstitial;
  const consumerEntryAdPlayedRef = useRef(false);
  const [aiRewardUnlocked, setAiRewardUnlocked] = useState(false);
  const [aiRunGrantNonce, setAiRunGrantNonce] = useState(0);
  const [rewardedAiAd, setRewardedAiAd] = useState<{
    open: boolean;
    videos: AdVideoRecord[];
    mode: 'enter_compare' | 'rerun_compare';
  } | null>(null);
  const [availableAppUpdate, setAvailableAppUpdate] = useState<AppVersionInfoDoc | null>(null);
  const [dismissedUpdateVersionCode, setDismissedUpdateVersionCode] = useState<number | null>(null);

  const syncStoreBackground = useCallback(
    async (storeId: number, preferServer = false) => {
      if (preferServer) {
        try {
          const res = await fetch(`/api/stores/${storeId}/background`);
          if (res.ok) {
            const parsed = await safeParseJsonResponse<{ backgroundUrl?: string }>(res);
            if (parsed.isJson && typeof parsed.data?.backgroundUrl === 'string') {
              setCustomBackgroundUrl(parsed.data.backgroundUrl);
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
            const parsed = await safeParseJsonResponse<{ backgroundUrl?: string }>(res);
            if (parsed.isJson) {
              setCustomBackgroundUrl(
                typeof parsed.data?.backgroundUrl === 'string' ? parsed.data.backgroundUrl : ''
              );
              return;
            }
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
          let resolvedBarcodeStore: StorePublicInfo | null = null;
          let resolvedFirestoreBg = '';

          try {
            const res = await fetch(`/api/stores/${barcodeStoreId}`);
            const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
            if (res.ok && parsed.isJson && parsed.data?.store) {
              resolvedBarcodeStore = parsed.data.store;
            }
          } catch {
            // Fall through to Firestore lookup
          }

          if (!resolvedBarcodeStore && isFirebaseConfigured) {
            const fsResult = await fetchStoreFromFirestore(barcodeStoreId);
            if (fsResult?.store) {
              resolvedBarcodeStore = fsResult.store;
              resolvedFirestoreBg = fsResult.customBackgroundUrl;
            }
          }

          if (!resolvedBarcodeStore) {
            throw new Error(copyRef.current.barcodeNotFound);
          }

          const store = normalizeStoreEntity(resolvedBarcodeStore);
          if (isTrialStore(store)) {
            throw new Error(copyRef.current.barcodeTrialLocked);
          }
          if (!cancelled) {
            setSelectedStore(store);
          }

          // Cache products locally too so consumer gets smooth browsing even if signal flickers
          try {
            let syncedFromServer = false;
            const prodRes = await fetch(`/api/products?storeId=${store.id}`);
            if (prodRes.ok) {
              const prodParsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(
                prodRes
              );
              const prodList = prodParsed.isJson ? prodParsed.data?.products : null;
              if (Array.isArray(prodList) && prodList.length > 0) {
                await dataRepository.bindActiveStore(store, { seedFromServerIfEmpty: false });
                await dataRepository.syncProductsSnapshot(store.id, prodList);
                syncedFromServer = true;
              }
            }
            if (!syncedFromServer && isFirebaseConfigured) {
              const fsProducts = await fetchStoreProductsFromFirestore(store.id);
              await dataRepository.bindActiveStore(store, { seedFromServerIfEmpty: false });
              if (fsProducts.length > 0) {
                await dataRepository.syncProductsSnapshot(store.id, fsProducts);
              }
            }
          } catch {
            // Keep working with whatever is cached or live fetch
          }

          if (resolvedFirestoreBg) {
            await saveDeviceCustomBackground(store.id, resolvedFirestoreBg).catch(() => {});
            if (!cancelled) setCustomBackgroundUrl(resolvedFirestoreBg);
          } else {
            await syncStoreBackground(store.id, true);
          }
        } catch (err: any) {
          if (!cancelled) {
            // Offline fallback if same store was previously cached on this device
            const meta = await dataRepository.getDeviceMeta().catch(() => null);
            if (meta?.storeInfo && meta.storeInfo.id === barcodeStoreId) {
              setSelectedStore(normalizeStoreEntity(meta.storeInfo));
              await syncStoreBackground(meta.storeInfo.id, false);
            } else {
              setBarcodeBootError(
                err?.message ? trRef.current(err.message) : copyRef.current.barcodeBootFail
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
        if (meta.storeInfo.isTrial || meta.storeInfo.id === 999901) {
          await dataRepository.clearTrialSession(meta.storeInfo.id).catch(() => {});
          return;
        }
        let resolvedStore = normalizeStoreEntity(meta.storeInfo);
        let refreshedRemotely = false;
        try {
          const res = await fetch(`/api/stores/${meta.storeInfo.id}`);
          if (res.ok) {
            const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
            if (parsed.isJson && parsed.data?.store) {
              resolvedStore = normalizeStoreEntity(parsed.data.store);
              await dataRepository.refreshActiveStore(resolvedStore);
              refreshedRemotely = true;
            }
          }
        } catch {
          // keep local device store info if offline
        }
        if (!refreshedRemotely && isFirebaseConfigured) {
          const fsStore = await fetchStoreFromFirestore(meta.storeInfo.id);
          if (fsStore?.store) {
            resolvedStore = normalizeStoreEntity(fsStore.store);
            await dataRepository.refreshActiveStore(resolvedStore);
            if (fsStore.customBackgroundUrl) {
              await saveDeviceCustomBackground(resolvedStore.id, fsStore.customBackgroundUrl).catch(
                () => {}
              );
            }
          }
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
    void loadHomeAds();
  }, [loadHomeAds]);

  useEffect(() => {
    return () => {
      revokeDeviceMediaUrls();
    };
  }, []);

  const activeVideoAds = useMemo(() => {
    const map = new Map<string, (typeof homeAds.topVideos)[number]>();
    for (const v of [...homeAds.topVideos, ...homeAds.bottomVideos]) {
      map.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
    }
    return interleaveAdsFairlyByBrand(Array.from(map.values()));
  }, [homeAds.topVideos, homeAds.bottomVideos]);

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
      document.title = `${selectedStore.name} — ${copy.pageTitleSuffix}`;
    } else {
      document.title = copy.pageTitleDefault;
    }
  }, [isBarcodeConsumerMode, selectedStore?.name, copy.pageTitleSuffix, copy.pageTitleDefault]);

  const refreshActiveStoreFromServer = useCallback(async () => {
    if (!selectedStore?.id || isTrialStore(selectedStore)) return;
    try {
      const res = await fetch(`/api/stores/${selectedStore.id}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
        if (parsed.isJson && parsed.data?.store) {
          const latest = normalizeStoreEntity(parsed.data.store);
          await dataRepository.refreshActiveStore(latest);
          setSelectedStore(latest);
          return;
        }
      }
    } catch {
      // Fall through to Firestore lookup
    }

    if (isFirebaseConfigured) {
      const fsStore = await fetchStoreFromFirestore(selectedStore.id);
      if (fsStore?.store) {
        const latest = normalizeStoreEntity(fsStore.store);
        await dataRepository.refreshActiveStore(latest);
        setSelectedStore(latest);
      }
    }
  }, [selectedStore]);

  // Multi-device live SSE + Firestore real-time sync per active store_id (excluding Trial Account)
  useEffect(() => {
    const storeId = selectedStore?.id;
    if (!storeId) return;

    const unsubscribeSse = subscribeToStoreEvents(storeId, (ev) => {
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

    if (!isFirebaseConfigured || isTrialStore(selectedStore)) {
      return unsubscribeSse;
    }

    let lastRemoteBg: string | null = null;
    const unsubStore = subscribeStoreInFirestore(storeId, ({ store, customBackgroundUrl: remoteBg }) => {
      const normalized = normalizeStoreEntity(store);
      void dataRepository.refreshActiveStore(normalized);
      setSelectedStore((prev) => {
        if (!prev || prev.id !== normalized.id) return normalized;
        if (
          prev.name === normalized.name &&
          prev.userId === normalized.userId &&
          prev.ownerUserId === normalized.ownerUserId &&
          prev.isActive === normalized.isActive &&
          prev.isSubscriptionValid === normalized.isSubscriptionValid &&
          prev.subscriptionEndAt === normalized.subscriptionEndAt &&
          prev.adMode === normalized.adMode &&
          prev.adPlan === normalized.adPlan &&
          prev.adEndAt === normalized.adEndAt &&
          prev.isAdPackageValid === normalized.isAdPackageValid
        ) {
          return prev;
        }
        return normalized;
      });

      if (remoteBg) {
        lastRemoteBg = remoteBg;
        void saveDeviceCustomBackground(storeId, remoteBg).catch(() => {});
        setCustomBackgroundUrl(remoteBg);
      } else if (lastRemoteBg && !remoteBg) {
        lastRemoteBg = '';
        void clearDeviceCustomBackground(storeId).catch(() => {});
        setCustomBackgroundUrl('');
      }
      dispatchLocalStoreSync('store', storeId);
    });

    let hadRemoteProducts = false;
    const unsubProducts = subscribeStoreProductsInFirestore(storeId, (remoteProducts) => {
      if (remoteProducts.length > 0 || hadRemoteProducts) {
        hadRemoteProducts = true;
        void dataRepository
          .syncProductsSnapshot(storeId, remoteProducts)
          .then(() => {
            dispatchLocalStoreSync('products', storeId);
          })
          .catch(() => {});
      }
    });

    const unsubOrders = subscribeStoreOrdersInFirestore(storeId, (remoteOrders) => {
      void dataRepository
        .syncOrdersSnapshot(storeId, remoteOrders)
        .then(() => {
          dispatchLocalStoreSync('orders', storeId);
        })
        .catch(() => {});
    });

    const unsubStoreAds = subscribeStoreAdsInFirestore(storeId, () => {
      void loadHomeAds();
      dispatchLocalStoreSync('ads', storeId);
    });

    const unsubDevAds = subscribeDeveloperAdsInFirestore(() => {
      void loadHomeAds();
      dispatchLocalStoreSync('ads', storeId);
    });

    return () => {
      unsubscribeSse();
      unsubStore();
      unsubProducts();
      unsubOrders();
      unsubStoreAds();
      unsubDevAds();
    };
  }, [
    selectedStore?.id,
    selectedStore?.isTrial,
    loadHomeAds,
    syncStoreBackground,
    refreshActiveStoreFromServer,
  ]);

  const checkAppUpdateFromFirestore = useCallback(async () => {
    if (!isFirebaseConfigured || !isOnline) return;
    try {
      const remoteVersion = await fetchAppVersionInfoFromFirestore();
      if (!remoteVersion) return;
      if (
        remoteVersion.version_code > CURRENT_APP_VERSION_CODE &&
        isSafeApkDownloadUrl(remoteVersion.apk_download_url)
      ) {
        setAvailableAppUpdate(remoteVersion);
      } else {
        setAvailableAppUpdate(null);
      }
    } catch {
      // Ignore offline/transient check errors so app startup continues smoothly
    }
  }, [isOnline]);

  useEffect(() => {
    void checkAppUpdateFromFirestore();
  }, [checkAppUpdateFromFirestore]);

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

  const openCheckoutWithAd = useCallback(() => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    setIsPostOrderRatingFlow(false);
    setView('checkout');
    if (view !== 'checkout' && activeVideoAds.length > 0) {
      const fairVideos = buildFairRandomVideoPlaylist(
        activeVideoAds,
        `video_${selectedStore?.id || 0}`
      );
      setAdInterstitial({
        open: true,
        videos: fairVideos,
        skipDelaySeconds: 5,
        contextLabel: copy.adCheckoutEntry,
        mode: 'checkout_entry',
      });
    }
  }, [activeVideoAds, copy.adCheckoutEntry, selectedStore, view]);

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
    openCheckoutWithAd();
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
    consumerEntryAdPlayedRef.current = false;
    setAiRewardUnlocked(false);
    setAiRunGrantNonce(0);
    setRewardedAiAd(null);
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
      setPostOrderWaitSec(5);
      setView('post_order_wait');
    },
    [alreadyRated, selectedStore?.id]
  );

  const openConsumerMenuWithAd = useCallback(
    (target: 'catalog' | 'compare', intent?: BerandaFeatureIntent | null) => {
      if (!selectedStore || !selectedStore.isSubscriptionValid) {
        setView('landing');
        return;
      }
      setIsPostOrderRatingFlow(false);
      const isEnteringConsumerFromHome =
        view === 'landing' || view === 'staff' || view === 'login';

      if (
        isEnteringConsumerFromHome &&
        !consumerEntryAdPlayedRef.current &&
        activeVideoAds.length > 0
      ) {
        consumerEntryAdPlayedRef.current = true;
        const fairVideos = buildFairRandomVideoPlaylist(
          activeVideoAds,
          `video_${selectedStore?.id || 0}`
        );
        setAdInterstitial({
          open: true,
          videos: fairVideos,
          skipDelaySeconds: 5,
          contextLabel: copy.adConsumerEntry,
          mode: 'consumer_entry',
          pendingTarget: target,
          pendingIntent: intent ?? null,
        });
        return;
      }

      setCatalogIntent(intent ?? null);
      setView(target);
    },
    [activeVideoAds, selectedStore, view, copy.adConsumerEntry]
  );

  const handleAdInterstitialComplete = useCallback(() => {
    const current = adInterstitialRef.current;
    if (!current) return;
    adInterstitialRef.current = null;
    setAdInterstitial(null);

    if (current.mode === 'consumer_entry') {
      setCatalogIntent(current.pendingIntent ?? null);
      setView(current.pendingTarget || 'catalog');
    } else if (current.mode === 'checkout_entry') {
      setView('checkout');
    }
  }, []);

  const hasVideoAds = activeVideoAds.length > 0;

  const openRewardedAiModal = useCallback(
    (mode: 'enter_compare' | 'rerun_compare') => {
      if (!selectedStore || !selectedStore.isSubscriptionValid) return;
      if (activeVideoAds.length === 0) {
        setAiRewardUnlocked(false);
        setAiRunGrantNonce((n) => n + 1);
        if (mode === 'enter_compare') setView('compare');
        return;
      }
      const fairVideos = buildFairRandomVideoPlaylist(
        activeVideoAds,
        `video_${selectedStore.id}`
      );
      setRewardedAiAd({
        open: true,
        videos: fairVideos,
        mode,
      });
    },
    [activeVideoAds, selectedStore]
  );

  const handleRequestCatalogAiComparison = useCallback(() => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    if (activeVideoAds.length === 0 || aiRewardUnlocked) {
      setAiRewardUnlocked(false);
      setAiRunGrantNonce((n) => n + 1);
      setView('compare');
      return;
    }
    openRewardedAiModal('enter_compare');
  }, [activeVideoAds.length, aiRewardUnlocked, openRewardedAiModal, selectedStore]);

  const handleRequestCompareRerunWithAd = useCallback(() => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    if (activeVideoAds.length === 0 || aiRewardUnlocked) {
      setAiRewardUnlocked(false);
      setAiRunGrantNonce((n) => n + 1);
      return;
    }
    openRewardedAiModal('rerun_compare');
  }, [activeVideoAds.length, aiRewardUnlocked, openRewardedAiModal, selectedStore]);

  const handleRewardedAiUseNow = useCallback(() => {
    const current = rewardedAiAd;
    setRewardedAiAd(null);
    setAiRewardUnlocked(false);
    setAiRunGrantNonce((n) => n + 1);
    if (!current || current.mode === 'enter_compare') {
      setView('compare');
    }
  }, [rewardedAiAd]);

  const handleRewardedAiKeepLater = useCallback(() => {
    setRewardedAiAd(null);
    setAiRewardUnlocked(true);
  }, []);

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

  const handleGuardConsumerNav = (targetView: 'catalog' | 'rating', intent?: BerandaFeatureIntent | null) => {
    if (!selectedStore || !selectedStore.isSubscriptionValid) {
      setView('landing');
      return;
    }
    setIsPostOrderRatingFlow(false);
    if (targetView === 'catalog') {
      setCatalogIntent(intent ?? null);
      setView('catalog');
      return;
    }
    setView(targetView);
  };

  const handleEndTrialSession = useCallback(
    async (noticeMsg: string) => {
      const trialStoreId = selectedStore?.isTrial ? selectedStore.id : undefined;
      consumerEntryAdPlayedRef.current = false;
      adInterstitialRef.current = null;
      setAdInterstitial(null);
      setAiRewardUnlocked(false);
      setAiRunGrantNonce(0);
      setRewardedAiAd(null);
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
      setLoggedInSales(null);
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

  // Automatic 30-minute Trial Account countdown & session expiration cleanup
  useEffect(() => {
    if (!isTrialMode || !trialExpiresAt) return;
    const tick = () => {
      const remaining = Math.ceil((trialExpiresAt - Date.now()) / 1000);
      if (remaining <= 0) {
        void handleEndTrialSession(copyRef.current.trialExpiredNotice);
        return;
      }
      setTrialRemainingSec(remaining);
    };
    tick();
    const timerId = window.setInterval(tick, 1000);
    return () => window.clearInterval(timerId);
  }, [isTrialMode, trialExpiresAt, handleEndTrialSession]);

  // Ensure Developer and Sales views can never be accessed while Trial Mode is active,
  // and recover automatically if state ever leaves a view without its required context.
  useEffect(() => {
    if (isTrialMode && (view === 'developer' || view === 'sales')) {
      setView('landing');
      return;
    }
    if (isBarcodeConsumerMode && (view === 'login' || view === 'staff' || view === 'sales' || view === 'developer')) {
      setView('landing');
      return;
    }
    if (view === 'sales' && !loggedInSales) {
      setView('login');
      return;
    }
    if (
      (view === 'catalog' || view === 'compare' || view === 'checkout' || view === 'rating') &&
      (!selectedStore || !selectedStore.isSubscriptionValid)
    ) {
      setView(selectedStore || isBarcodeConsumerMode ? 'landing' : 'login');
      return;
    }
    if (view === 'compare' && selectedProducts.length < 2) {
      setView('catalog');
      return;
    }
    if ((view === 'post_order_wait' || view === 'post_order_done') && !selectedStore) {
      setView(isBarcodeConsumerMode ? 'landing' : 'login');
    }
  }, [isTrialMode, isBarcodeConsumerMode, view, loggedInSales, selectedStore, selectedProducts.length]);

  const handleLogoutToLogin = () => {
    if (isTrialMode) {
      void handleEndTrialSession('');
      return;
    }
    consumerEntryAdPlayedRef.current = false;
    adInterstitialRef.current = null;
    setAdInterstitial(null);
    setAiRewardUnlocked(false);
    setAiRunGrantNonce(0);
    setRewardedAiAd(null);
    setSelectedProducts([]);
    setCartItems([]);
    setCustomerOrderInfo(null);
    setInitialDevToken(null);
    setInitialOwnerAuth(null);
    setInitialTrialAuth(null);
    setLoggedInSales(null);
    setView('login');
  };

  const showBottomNav =
    view !== 'login' &&
    view !== 'sales' &&
    view !== 'developer' &&
    view !== 'post_order_wait' &&
    view !== 'post_order_done' &&
    !(isBarcodeConsumerMode && (barcodeBootLoading || Boolean(barcodeBootError)));

  return (
    <div className="relative min-h-screen flex flex-col text-[#1E293B] overflow-x-clip">
      {customBackgroundUrl ? (
        <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
          <img src={customBackgroundUrl} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-white/65 backdrop-blur-[1px]" />
        </div>
      ) : (
        <AnimatedBabyBackground />
      )}

      {/* Slim Pastel Top Bar (Hidden on startup login screen and dedicated Sales portal) */}
      {view !== 'login' && view !== 'sales' && (
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-sky-200/70 shadow-[0_6px_22px_rgba(148,163,184,0.14)] text-[#1E293B]">
          <div className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12 h-12 sm:h-15 2xl:h-18 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => {
                consumerEntryAdPlayedRef.current = false;
                setIsPostOrderRatingFlow(false);
                setView('landing');
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer min-w-0 flex-1 md:flex-none"
            >
              <LoginBabyFaceIcon className="w-7 h-7 sm:w-9 sm:h-9 2xl:w-11 2xl:h-11 shrink-0" />
              <div className="min-w-0">
                <span className="block font-display text-[14px] sm:text-xl 2xl:text-2xl font-extrabold tracking-tight text-[#1E293B] truncate max-w-[160px] sm:max-w-[280px] md:max-w-none leading-tight">
                  {isBarcodeConsumerMode && selectedStore?.name ? (
                    selectedStore.name
                  ) : (
                    <>
                      Smart Baby <span className="text-[#0284C7]">Assistant</span>
                    </>
                  )}
                </span>
                {isBarcodeConsumerMode && selectedStore?.name && (
                  <span className="block text-[10px] sm:text-xs font-semibold text-[#475569] truncate">
                    Smart Baby Assistant
                  </span>
                )}
              </div>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {isTrialMode && (
                <div
                  role="timer"
                  aria-live="off"
                  title={copy.trialTimeRemainingTitle}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFBEB] border border-amber-200 text-[#1E293B] text-xs 2xl:text-sm font-mono font-bold tabular-nums shrink-0"
                >
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {copy.trialBadgePrefix} {formatTrialCountdown(trialRemainingSec)}
                  </span>
                </div>
              )}

              <div className="hidden sm:block">
                <PWAInstallButton />
              </div>

              <button
                type="button"
                onClick={() => {
                  setCatalogIntent(null);
                  if (view === 'catalog') {
                    handleGuardConsumerNav('rating');
                  } else {
                    openConsumerMenuWithAd('catalog', null);
                  }
                }}
                className="btn-pastel-spring min-h-[36px] sm:min-h-[40px] 2xl:min-h-[46px] px-2.5 sm:px-4 2xl:px-5 py-1.5 rounded-full bg-gradient-to-r from-[#FEF08A] via-[#FDE68A] to-[#FDE047] hover:brightness-[1.03] border border-amber-300/80 shadow-[0_4px_14px_rgba(253,230,138,0.42)] text-[#1E293B] text-[11px] sm:text-sm 2xl:text-base font-extrabold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PastelBagHeartIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>{view === 'catalog' ? copy.ratingBtnShort : copy.shopBtnShort}</span>
                {(view === 'catalog' ? copy.ratingBtnRest : copy.shopBtnRest) && (
                  <span className="hidden sm:inline">
                    {view === 'catalog' ? copy.ratingBtnRest : copy.shopBtnRest}
                  </span>
                )}
              </button>

              {!isBarcodeConsumerMode && (
                <>
                  {!isTrialMode && (
                    <button
                      type="button"
                      onClick={() => setView('developer')}
                      className={`inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] 2xl:min-h-[42px] text-xs 2xl:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 sm:px-3 py-1.5 rounded-full border ${
                        view === 'developer'
                          ? 'text-[#0369A1] bg-[#E0F2FE] border-sky-300'
                          : 'text-[#475569] bg-sky-50/70 border-sky-200/70 hover:text-[#1E293B] hover:bg-sky-100/80'
                      }`}
                      title={copy.devTooltip}
                      aria-label={copy.devAria}
                    >
                      <Lock className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                      <span className="hidden lg:inline">{copy.devLabel}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLogoutToLogin}
                    className="inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] 2xl:min-h-[42px] text-xs 2xl:text-sm font-bold text-[#475569] bg-rose-50/70 border border-rose-200/70 hover:text-rose-700 hover:bg-rose-100/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 sm:px-3 py-1.5 rounded-full"
                    title={copy.logoutTooltip}
                    aria-label={copy.logoutTooltip}
                  >
                    <LogOut className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                    <span className="hidden lg:inline">{copy.logoutLabel}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {isTrialMode && (
            <div className="sm:hidden flex items-center justify-center gap-1.5 px-3 py-1 bg-[#FFFBEB] border-t border-amber-200 text-[11px] font-bold text-[#1E293B]">
              <Clock className="w-3 h-3 text-amber-600" />
              <span>{copy.trialMobilePrefix}</span>
              <span className="font-mono tabular-nums text-amber-800">
                {formatTrialCountdown(trialRemainingSec)}
              </span>
            </div>
          )}
        </header>
      )}

      {!isOnline && (
        <div
          role="status"
          className="relative z-20 bg-[#FEF3C7] border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-[#1E293B] flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-700" />
          <span>{copy.offlineBanner}</span>
        </div>
      )}

      <div className={`relative z-10 flex-1 ${showBottomNav ? 'pb-20 sm:pb-24' : ''}`}>
        {view === 'login' && !isBarcodeConsumerMode && (
          <InitialLoginView
            isOnline={isOnline}
            sessionNotice={loginNotice}
            onClearSessionNotice={() => setLoginNotice('')}
            onStoreLoginSuccess={(store, role, token) => {
              const normalizedStore = normalizeStoreEntity(store);
              setLoggedInSales(null);
              setSelectedStore(normalizedStore);
              setSelectedProducts([]);
              setCartItems([]);
              setCustomerOrderInfo(null);
              setSessionId(createSessionId());
              setAlreadyRated(false);
              setAiRewardUnlocked(false);
              setAiRunGrantNonce(0);
              setRewardedAiAd(null);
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
              setLoggedInSales(null);
              setInitialDevToken(token);
              setInitialOwnerAuth(null);
              setView('developer');
            }}
            onSalesLoginSuccess={(sales) => {
              setIsTrialMode(false);
              setTrialExpiresAt(null);
              setInitialTrialAuth(null);
              setInitialDevToken(null);
              setInitialOwnerAuth(null);
              setSelectedStore(null);
              setSelectedProducts([]);
              setCartItems([]);
              setCustomerOrderInfo(null);
              setLoginNotice('');
              setLoggedInSales(sales);
              setView('sales');
            }}
          />
        )}

        {isBarcodeConsumerMode && barcodeBootLoading && (
          <main className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
            <div className="bg-white/90 rounded-3xl border border-sky-200 p-6 shadow-[0_14px_36px_rgba(148,163,184,0.18)] space-y-3">
              <Loader2 className="w-8 h-8 text-[#0284C7] animate-spin mx-auto" />
              <p className="text-sm font-bold text-[#1E293B]">{copy.loadingCatalog}</p>
            </div>
          </main>
        )}

        {isBarcodeConsumerMode && !barcodeBootLoading && barcodeBootError && (
          <main className="max-w-md mx-auto px-4 py-16">
            <div className="bg-white rounded-3xl border border-rose-200 p-6 text-center space-y-3 shadow-[0_18px_45px_rgba(148,163,184,0.2)]">
              <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
              <h1 className="font-display text-lg font-bold text-[#1E293B]">
                {copy.storeCannotOpen}
              </h1>
              <p className="text-sm text-[#475569]">{tr(barcodeBootError)}</p>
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
              if (
                intent === 'compare' &&
                selectedProducts.length >= 2 &&
                selectedStore?.isSubscriptionValid &&
                (!hasVideoAds || aiRewardUnlocked)
              ) {
                setAiRewardUnlocked(false);
                setAiRunGrantNonce((n) => n + 1);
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
            hasVideoAds={hasVideoAds}
            aiRewardUnlocked={aiRewardUnlocked}
            onToggleSelectProduct={handleToggleSelectProduct}
            onResetSelection={() => setSelectedProducts([])}
            onStartAIComparison={handleRequestCatalogAiComparison}
            onBuyProduct={handleBuyProduct}
            onOpenCheckout={openCheckoutWithAd}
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
            hasVideoAds={hasVideoAds}
            aiRewardUnlocked={aiRewardUnlocked}
            aiRunGrantNonce={aiRunGrantNonce}
            onRequestAiWithAd={handleRequestCompareRerunWithAd}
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
          <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-16 2xl:py-20">
            <section className="animate-pastel-enter rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-11 2xl:p-14 shadow-[0_20px_50px_rgba(148,163,184,0.22)] text-center space-y-6">
              <NurseryBabyAvatar className="w-16 h-16 sm:w-20 sm:h-20 2xl:w-24 2xl:h-24 mx-auto" />

              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold max-w-full break-words">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {copy.postOrderSentPrefix} {selectedStore.name}
                  </span>
                </p>
                <h1
                  className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B] leading-snug max-w-lg 2xl:max-w-xl mx-auto"
                  style={{ textWrap: 'balance' }}
                >
                  {copy.postOrderPrompt}
                </h1>
              </div>

              <div className="flex flex-col items-center gap-2.5">
                <div
                  role="timer"
                  aria-live="polite"
                  className="w-20 h-20 sm:w-24 sm:h-24 2xl:w-28 2xl:h-28 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FDE68A] to-[#FDE047] border border-amber-300 shadow-[0_12px_28px_rgba(253,230,138,0.55)] flex items-center justify-center"
                >
                  <span className="font-display text-3xl sm:text-4xl 2xl:text-5xl font-black text-[#1E293B] tabular-nums">
                    {postOrderWaitSec}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#475569] font-semibold">
                  {copy.redirectingRating.replace('{{sec}}', String(postOrderWaitSec))}
                </p>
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
          <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-16 2xl:py-20">
            <section className="animate-pastel-enter rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-11 2xl:p-14 shadow-[0_20px_50px_rgba(148,163,184,0.22)] text-center space-y-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 2xl:w-24 2xl:h-24 rounded-full bg-gradient-to-b from-[#E0F2FE] to-[#A7F3D0] border border-sky-200 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 2xl:w-12 2xl:h-12 text-[#059669]" />
              </div>

              <div className="space-y-3">
                <h1
                  className="font-display text-xl sm:text-3xl 2xl:text-4xl font-extrabold text-[#1E293B] leading-snug max-w-lg 2xl:max-w-xl mx-auto"
                  style={{ textWrap: 'balance' }}
                >
                  {copy.postOrderReadyTitle}
                </h1>
                <p className="text-xs sm:text-sm 2xl:text-base text-[#475569] tabular-nums">
                  {copy.postOrderThanks.replace('{{sec}}', String(postOrderDoneSec))}
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetKioskSession}
                className="btn-pastel-spring min-h-[48px] 2xl:min-h-[54px] px-7 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm 2xl:text-base inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_24px_rgba(125,211,252,0.3)]"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>{copy.backHomeBtn}</span>
              </button>
            </section>
          </main>
        )}

        {homeAds.banners.length > 0 &&
          selectedStore &&
          selectedStore.isSubscriptionValid &&
          (view === 'catalog' || view === 'compare' || view === 'checkout' || view === 'rating') && (
            <div
              className={`w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 mt-2 ${
                view === 'catalog' && selectedProducts.length > 0 ? 'pb-28' : 'pb-8'
              }`}
            >
              <HomeAdBannerBar banners={homeAds.banners} storeId={selectedStore?.id} />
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
                  let active: StorePublicInfo | undefined;
                  const res = await fetch('/api/stores');
                  if (res.ok) {
                    const parsed = await safeParseJsonResponse<{ stores?: StorePublicInfo[] }>(res);
                    const list = parsed.isJson ? parsed.data?.stores || [] : [];
                    active = list.find((s) => s.isRegistered && s.isSubscriptionValid);
                  }
                  if (!active && isFirebaseConfigured) {
                    const fsStores = await listStoresFromFirestore();
                    active = fsStores.find((s) => s.isRegistered && s.isSubscriptionValid);
                  }
                  if (active) {
                    const bound = await dataRepository.bindActiveStore(active, {
                      seedFromServerIfEmpty: true,
                    });
                    setSelectedStore(bound);
                  }
                } catch {
                  // ignore offline error
                }
              }
            }}
            onAdsChanged={loadHomeAds}
            onAppVersionUpdated={() => {
              setDismissedUpdateVersionCode(null);
              void checkAppUpdateFromFirestore();
            }}
          />
        )}

        {view === 'sales' && loggedInSales && !isBarcodeConsumerMode && !isTrialMode && (
          <SalesPortalView
            salesAccount={loggedInSales}
            isOnline={isOnline}
            onLogoutSales={() => {
              setLoggedInSales(null);
              setView('login');
            }}
          />
        )}
      </div>

      {/* Bottom Navigation Bar (Accessible across mobile, tablet, desktop & Smart TV) */}
      {showBottomNav && (
        <nav
          aria-label={copy.navAria}
          className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-lg border-t border-sky-200/80 shadow-[0_-8px_28px_rgba(148,163,184,0.16)] pb-[env(safe-area-inset-bottom)]"
        >
          <div
            className={`max-w-3xl mx-auto px-1.5 sm:px-4 h-[58px] sm:h-16 grid ${
              isBarcodeConsumerMode ? 'grid-cols-4' : 'grid-cols-5'
            } items-center gap-1`}
          >
            <button
              type="button"
              onClick={() => {
                consumerEntryAdPlayedRef.current = false;
                setIsPostOrderRatingFlow(false);
                setView('landing');
              }}
              className={`min-h-[46px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                view === 'landing'
                  ? 'bg-[#E0F2FE] text-[#0369A1] font-extrabold shadow-xs'
                  : 'text-[#475569] hover:text-[#1E293B] hover:bg-sky-50/70 font-semibold'
              }`}
            >
              <Home className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs leading-none whitespace-nowrap">
                {copy.navHome}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCatalogIntent(null);
                handleGuardConsumerNav('catalog');
              }}
              className={`min-h-[46px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                (view === 'catalog' && catalogIntent !== 'ai_search') ||
                view === 'compare' ||
                view === 'checkout'
                  ? 'bg-[#D1FAE5] text-[#047857] font-extrabold shadow-xs'
                  : 'text-[#475569] hover:text-[#1E293B] hover:bg-emerald-50/70 font-semibold'
              }`}
            >
              <LayoutGrid className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs leading-none whitespace-nowrap">
                {copy.navCatalog}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleGuardConsumerNav('catalog', 'ai_search')}
              className={`min-h-[46px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                view === 'catalog' && catalogIntent === 'ai_search'
                  ? 'bg-[#FEF3C7] text-[#92400E] font-extrabold shadow-xs'
                  : 'text-[#475569] hover:text-[#1E293B] hover:bg-amber-50/70 font-semibold'
              }`}
            >
              <Sparkles className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs leading-none whitespace-nowrap">
                {copy.navAiSearch}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleGuardConsumerNav('rating')}
              className={`min-h-[46px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                view === 'rating'
                  ? 'bg-[#FFEDD5] text-[#C2410C] font-extrabold shadow-xs'
                  : 'text-[#475569] hover:text-[#1E293B] hover:bg-orange-50/70 font-semibold'
              }`}
            >
              <Star className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs leading-none whitespace-nowrap">
                {copy.navRating}
              </span>
            </button>

            {!isBarcodeConsumerMode && (
              <button
                type="button"
                onClick={() => {
                  consumerEntryAdPlayedRef.current = false;
                  setIsPostOrderRatingFlow(false);
                  setView('staff');
                }}
                className={`min-h-[46px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  view === 'staff'
                    ? 'bg-[#E0F2FE] text-[#0369A1] font-extrabold shadow-xs'
                    : 'text-[#475569] hover:text-[#1E293B] hover:bg-sky-50/70 font-semibold'
                }`}
              >
                <UserCog className="w-5 h-5 shrink-0" />
                <span className="text-[10px] sm:text-xs leading-none whitespace-nowrap">
                  {copy.navStaff}
                </span>
              </button>
            )}
          </div>
        </nav>
      )}

      {adInterstitial?.open && (
        <VideoAdInterstitialModal
          open={adInterstitial.open}
          videos={adInterstitial.videos}
          skipDelaySeconds={adInterstitial.skipDelaySeconds}
          contextLabel={adInterstitial.contextLabel}
          onVideoShown={(shownVideo) => {
            recordVideoAdImpression(
              `video_${selectedStore?.id || 0}`,
              shownVideo,
              activeVideoAds
            );
          }}
          onComplete={handleAdInterstitialComplete}
        />
      )}

      {rewardedAiAd?.open && (
        <RewardedAiVideoModal
          open={rewardedAiAd.open}
          videos={rewardedAiAd.videos}
          onVideoShown={(shownVideo) => {
            recordVideoAdImpression(
              `video_${selectedStore?.id || 0}`,
              shownVideo,
              activeVideoAds
            );
          }}
          onUseAiNow={handleRewardedAiUseNow}
          onKeepRewardAndClose={handleRewardedAiKeepLater}
        />
      )}

      {availableAppUpdate &&
        (availableAppUpdate.force_update ||
          dismissedUpdateVersionCode !== availableAppUpdate.version_code) && (
          <AppUpdateModal
            open={true}
            versionInfo={availableAppUpdate}
            currentVersion={CURRENT_APP_VERSION}
            currentVersionCode={CURRENT_APP_VERSION_CODE}
            onDismissLater={() =>
              setDismissedUpdateVersionCode(availableAppUpdate.version_code)
            }
          />
        )}
    </div>
  );
}
