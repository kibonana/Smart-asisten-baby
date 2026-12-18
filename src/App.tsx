import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Home,
  Loader2,
  Lock,
  LogOut,
  WifiOff,
} from 'lucide-react';
import { AppUpdateModal } from './components/AppUpdateModal';
import { CheckoutReceiptView } from './components/CheckoutReceiptView';
import { ConsumerCatalogView } from './components/ConsumerCatalogView';
import { ConsumerOrderTrackerSection } from './components/ConsumerOrderTrackerSection';
import { ConsumerStoreSelectorView } from './components/ConsumerStoreSelectorView';
import { DeveloperPortalErrorBoundary } from './components/DeveloperPortalErrorBoundary';
import { DeveloperPortalView } from './components/DeveloperPortalView';
import { DevicePermissionsModal } from './components/DevicePermissionsModal';
import { DuluinBackdrop } from './components/DuluinBackdrop';
import { HomeAdBannerBar } from './components/HomeAdBannerBar';
import { InitialLoginView } from './components/InitialLoginView';
import { LandingView } from './components/LandingView';
import { DuluinLogoMark, PastelBagHeartIcon } from './components/MockupIcons';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RatingView } from './components/RatingView';
import { RoleErrorBoundary } from './components/RoleErrorBoundary';
import { StaffPortalView } from './components/StaffPortalView';
import { VideoAdInterstitialModal } from './components/VideoAdInterstitialModal';
import {
  CURRENT_APP_VERSION,
  CURRENT_APP_VERSION_CODE,
} from './config/appVersion';
import { parseStoreBarcodeRoute, type StoreBarcodeRoute } from './config/appUrl';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useI18n } from './i18n/I18nContext';
import type { AppLanguage } from './i18n/types';
import { safeParseJsonResponse } from './services/apiClient';
import {
  clearAllSavedSessions,
  getSavedConsumerSession,
  getSavedDevSession,
  getSavedStoreSession,
  validatePersistedSession,
} from './services/authService';
import {
  clearNotificationDeepLinkFromUrl,
  parseNotificationDeepLinkFromLocation,
  subscribeNotificationDeepLinks,
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
  unsubscribeCurrentPushDevice,
  type DuluinNotificationDeepLink,
} from './services/notificationService';
import {
  registerDevicePushToken,
  revokeDevicePushToken,
  subscribeForegroundFcmMessages,
} from './services/deviceTokenService';
import { subscribeLocalPushBroadcasts } from './services/notificationTrigger';
import { getOrderDisplayNumber } from './utils/orderNumber';
import {
  dismissRegisterPermissionPromptForever,
  hasShownRegisterPermissionPromptOnce,
  inspectAllDevicePermissions,
  markRegisterPermissionPromptShownOnce,
  shouldPromptPostLoginPermissions,
} from './services/permissionsService';
import { dataRepository, normalizeStoreEntity } from './services/dataRepository';
import { isFirebaseConfigured, testConnection } from './services/firebase';
import {
  fetchAppVersionInfoFromFirestore,
  fetchStoreFromFirestore,
  fetchStoreProductsFromFirestore,
  isSafeApkDownloadUrl,
  listStoresFromFirestore,
  subscribeDeveloperAdsInFirestore,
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
import {
  getTrackedConsumerReceipts,
  saveTrackedConsumerReceipt,
} from './storage/consumerTracker';
import type {
  AdVideoRecord,
  CartItem,
  ConsumerAccount,
  CustomerOrderInfo,
  DevTab,
  HomeAdsPayload,
  ProductRecord,
  SalesOrderRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from './types';
import {
  buildFairRandomVideoPlaylist,
  interleaveAdsFairlyByBrand,
  recordVideoAdImpression,
  resolveRecordBrandKey,
} from './utils/adBrandUtils';
import { dispatchLocalStoreSync, subscribeToStoreEvents } from './utils/storeSync';

type AppView =
  | 'login'
  | 'consumer_stores'
  | 'landing'
  | 'catalog'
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

function getInitialBarcodeRoute(): StoreBarcodeRoute {
  if (typeof window === 'undefined') {
    return { storeId: null, storeSlug: null, directCatalog: false };
  }
  return parseStoreBarcodeRoute(window.location);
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

interface AppUiCopy {
  adCheckoutLabel: string;
  adCatalogLabel: string;
  notifConfirmedTitle: (receipt: string) => string;
  notifConfirmedBody: (store: string, count: number) => string;
  ratingBtn: string;
  devShort: string;
  logoutShort: string;
  barcodeOpening: string;
  barcodeFailedTitle: string;
  postOrderSentBadge: (store: string) => string;
  postOrderWaitAsk: string;
  postOrderRedirectIn: (sec: number) => string;
  postOrderDoneTitle: string;
  postOrderDoneRedirect: (sec: number) => string;
  backHomeBtn: string;
  mainNavAria: string;
  storeFallback: string;
  barcodeOfflineErr: string;
}

const APP_UI_COPY: Record<AppLanguage, AppUiCopy> = {
  id: {
    adCheckoutLabel: 'Iklan Sponsor · Rincian Orderan',
    adCatalogLabel: 'Iklan Pembuka Katalog Toko',
    notifConfirmedTitle: (receipt) => `Pesanan Dikonfirmasi ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} menerima pesanan Anda (${count} item).`,
    ratingBtn: 'Penilaian',
    devShort: 'Pengembang',
    logoutShort: 'Keluar',
    barcodeOpening: 'Membuka halaman toko Duluin...',
    barcodeFailedTitle: 'Toko Tidak Dapat Dibuka',
    postOrderSentBadge: (store) => `Orderan Berhasil Dikirim ke ${store}`,
    postOrderWaitAsk: 'Sambil menunggu orderan kamu disiapkan, bantu rating pengalaman belanja di sini yuk.',
    postOrderRedirectIn: (sec) => `Menuju halaman penilaian dalam ${sec} detik...`,
    postOrderDoneTitle: 'Pesanan Anda sedang dipantau real-time dan notifikasi siap diambil akan muncul otomatis.',
    postOrderDoneRedirect: (sec) => `Terima kasih atas penilaian Anda · Kembali ke Beranda dalam ${sec} detik`,
    backHomeBtn: 'Kembali ke Beranda',
    mainNavAria: 'Navigasi Utama',
    storeFallback: 'Toko',
    barcodeOfflineErr: 'Gagal memuat toko dari barcode. Periksa koneksi internet Anda.',
  },
  en: {
    adCheckoutLabel: 'Sponsored Ad · Order Summary',
    adCatalogLabel: 'Store Catalog Welcome Ad',
    notifConfirmedTitle: (receipt) => `Order Confirmed ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} received your order (${count} items).`,
    ratingBtn: 'Rating',
    devShort: 'Developer',
    logoutShort: 'Sign Out',
    barcodeOpening: 'Opening Duluin store page...',
    barcodeFailedTitle: 'Unable to Open Store',
    postOrderSentBadge: (store) => `Order Sent to ${store}`,
    postOrderWaitAsk: 'While your order is being prepared, rate your shopping experience here.',
    postOrderRedirectIn: (sec) => `Opening rating page in ${sec}s...`,
    postOrderDoneTitle: 'Your order is tracked in real time and a pickup alert will appear automatically when ready.',
    postOrderDoneRedirect: (sec) => `Thank you for your feedback · Returning Home in ${sec}s`,
    backHomeBtn: 'Back to Home',
    mainNavAria: 'Main Navigation',
    storeFallback: 'Store',
    barcodeOfflineErr: 'Failed to load store from barcode. Check your internet connection.',
  },
  de: {
    adCheckoutLabel: 'Gesponserte Anzeige · Bestellübersicht',
    adCatalogLabel: 'Willkommensanzeige · Shop-Katalog',
    notifConfirmedTitle: (receipt) => `Bestellung bestätigt ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} hat Ihre Bestellung erhalten (${count} Artikel).`,
    ratingBtn: 'Bewertung',
    devShort: 'Entwickler',
    logoutShort: 'Abmelden',
    barcodeOpening: 'Duluin-Shop wird geöffnet...',
    barcodeFailedTitle: 'Shop konnte nicht geöffnet werden',
    postOrderSentBadge: (store) => `Bestellung an ${store} gesendet`,
    postOrderWaitAsk: 'Während Ihre Bestellung vorbereitet wird, bewerten Sie bitte kurz Ihr Einkaufserlebnis.',
    postOrderRedirectIn: (sec) => `Weiter zur Bewertung in ${sec} Sek....`,
    postOrderDoneTitle: 'Ihre Bestellung wird live verfolgt und eine Abholbenachrichtigung erscheint automatisch.',
    postOrderDoneRedirect: (sec) => `Vielen Dank für Ihre Bewertung · Startseite in ${sec} Sek.`,
    backHomeBtn: 'Zur Startseite',
    mainNavAria: 'Hauptnavigation',
    storeFallback: 'Geschäft',
    barcodeOfflineErr: 'Shop konnte nicht über den Barcode geladen werden. Internetverbindung prüfen.',
  },
  vi: {
    adCheckoutLabel: 'Quảng cáo · Chi tiết đơn hàng',
    adCatalogLabel: 'Quảng cáo mở đầu danh mục',
    notifConfirmedTitle: (receipt) => `Đã xác nhận đơn ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} đã nhận đơn hàng của bạn (${count} món).`,
    ratingBtn: 'Đánh giá',
    devShort: 'Nhà phát triển',
    logoutShort: 'Đăng xuất',
    barcodeOpening: 'Đang mở trang cửa hàng Duluin...',
    barcodeFailedTitle: 'Không thể mở cửa hàng',
    postOrderSentBadge: (store) => `Đã gửi đơn thành công tới ${store}`,
    postOrderWaitAsk: 'Trong khi chờ cửa hàng chuẩn bị đơn, hãy đánh giá trải nghiệm mua sắm của bạn nhé.',
    postOrderRedirectIn: (sec) => `Chuyển sang trang đánh giá sau ${sec} giây...`,
    postOrderDoneTitle: 'Đơn hàng đang được theo dõi trực tiếp và thông báo nhận hàng sẽ tự động hiển thị.',
    postOrderDoneRedirect: (sec) => `Cảm ơn đánh giá của bạn · Quay về trang chủ sau ${sec} giây`,
    backHomeBtn: 'Quay về Trang chủ',
    mainNavAria: 'Điều hướng chính',
    storeFallback: 'Cửa hàng',
    barcodeOfflineErr: 'Không thể tải cửa hàng từ mã vạch. Vui lòng kiểm tra kết nối mạng.',
  },
  tl: {
    adCheckoutLabel: 'Sponsored Ad · Buod ng Order',
    adCatalogLabel: 'Pambungad na Ad ng Katalogo',
    notifConfirmedTitle: (receipt) => `Nakumpirma ang Order ${receipt}`,
    notifConfirmedBody: (store, count) => `Natanggap ng ${store} ang iyong order (${count} item).`,
    ratingBtn: 'Rating',
    devShort: 'Developer',
    logoutShort: 'Mag-logout',
    barcodeOpening: 'Binubuksan ang pahina ng tindahan sa Duluin...',
    barcodeFailedTitle: 'Hindi Mabuksan ang Tindahan',
    postOrderSentBadge: (store) => `Matagumpay na Naipadala ang Order sa ${store}`,
    postOrderWaitAsk: 'Habang inihahanda ang iyong order, i-rate ang karanasan mo sa pamimili rito.',
    postOrderRedirectIn: (sec) => `Pupunta sa pahina ng rating sa loob ng ${sec} segundo...`,
    postOrderDoneTitle: 'Sinusubaybayan nang real-time ang iyong order at awtomatikong lalabas ang abiso kapag handa na.',
    postOrderDoneRedirect: (sec) => `Salamat sa iyong feedback · Babalik sa Home sa ${sec} segundo`,
    backHomeBtn: 'Bumalik sa Home',
    mainNavAria: 'Pangunahing Nabigasyon',
    storeFallback: 'Tindahan',
    barcodeOfflineErr: 'Nabigong i-load ang tindahan mula sa barcode. Suriin ang iyong internet.',
  },
  ko: {
    adCheckoutLabel: '스폰서 광고 · 주문 내역',
    adCatalogLabel: '매장 카탈로그 오프닝 광고',
    notifConfirmedTitle: (receipt) => `주문 접수 완료 ${receipt}`,
    notifConfirmedBody: (store, count) => `${store}에서 주문을 접수했습니다 (${count}개 품목).`,
    ratingBtn: '평가하기',
    devShort: '개발자',
    logoutShort: '로그아웃',
    barcodeOpening: 'Duluin 매장 페이지를 여는 중...',
    barcodeFailedTitle: '매장을 열 수 없습니다',
    postOrderSentBadge: (store) => `${store}(으)로 주문이 전송되었습니다`,
    postOrderWaitAsk: '주문이 준비되는 동안 이곳에서의 쇼핑 경험을 평가해 주세요.',
    postOrderRedirectIn: (sec) => `${sec}초 후 평가 페이지로 이동합니다...`,
    postOrderDoneTitle: '주문이 실시간으로 추적되고 있으며 준비 완료 시 픽업 알림이 자동으로 표시됩니다.',
    postOrderDoneRedirect: (sec) => `평가해 주셔서 감사합니다 · ${sec}초 후 홈으로 이동`,
    backHomeBtn: '홈으로 돌아가기',
    mainNavAria: '주요 탐색',
    storeFallback: '매장',
    barcodeOfflineErr: '바코드에서 매장을 불러오지 못했습니다. 인터넷 연결을 확인하세요.',
  },
  ja: {
    adCheckoutLabel: 'スポンサー広告 · ご注文明細',
    adCatalogLabel: '店舗カタログ開始広告',
    notifConfirmedTitle: (receipt) => `ご注文受付完了 ${receipt}`,
    notifConfirmedBody: (store, count) => `${store}がご注文を受け付けました（${count}点）。`,
    ratingBtn: '評価する',
    devShort: '開発者',
    logoutShort: 'ログアウト',
    barcodeOpening: 'Duluin店舗ページを開いています...',
    barcodeFailedTitle: '店舗を開けません',
    postOrderSentBadge: (store) => `${store}へ注文を送信しました`,
    postOrderWaitAsk: '商品の準備中に、こちらでのお買い物体験をぜひご評価ください。',
    postOrderRedirectIn: (sec) => `あと${sec}秒で評価ページへ移動します...`,
    postOrderDoneTitle: 'ご注文はリアルタイムで追跡されており、準備完了時に受取通知が自動で届きます。',
    postOrderDoneRedirect: (sec) => `ご評価ありがとうございます · ${sec}秒後にホームへ戻ります`,
    backHomeBtn: 'ホームに戻る',
    mainNavAria: 'メインナビゲーション',
    storeFallback: '店舗',
    barcodeOfflineErr: 'バーコードから店舗を読み込めませんでした。通信接続をご確認ください。',
  },
  ar: {
    adCheckoutLabel: 'إعلان ممول · تفاصيل الطلب',
    adCatalogLabel: 'إعلان افتتاح كتالوج المتجر',
    notifConfirmedTitle: (receipt) => `تم تأكيد الطلب ${receipt}`,
    notifConfirmedBody: (store, count) => `استلم ${store} طلبك (${count} منتجات).`,
    ratingBtn: 'التقييم',
    devShort: 'المطوّر',
    logoutShort: 'تسجيل الخروج',
    barcodeOpening: 'جارٍ فتح صفحة متجر Duluin...',
    barcodeFailedTitle: 'تعذر فتح المتجر',
    postOrderSentBadge: (store) => `تم إرسال الطلب بنجاح إلى ${store}`,
    postOrderWaitAsk: 'أثناء تجهيز طلبك، شاركنا تقييمك لتجربة التسوق هنا.',
    postOrderRedirectIn: (sec) => `الانتقال إلى صفحة التقييم خلال ${sec} ثوانٍ...`,
    postOrderDoneTitle: 'يتم متابعة طلبك لحظيًا وسيظهر إشعار الجاهزية للاستلام تلقائيًا.',
    postOrderDoneRedirect: (sec) => `شكرًا لتقييمك · العودة إلى الرئيسية خلال ${sec} ثوانٍ`,
    backHomeBtn: 'العودة إلى الرئيسية',
    mainNavAria: 'التنقل الرئيسي',
    storeFallback: 'المتجر',
    barcodeOfflineErr: 'تعذر تحميل المتجر من الباركود. تحقق من اتصالك بالإنترنت.',
  },
  zh: {
    adCheckoutLabel: '赞助广告 · 订单详情',
    adCatalogLabel: '门店目录开屏广告',
    notifConfirmedTitle: (receipt) => `订单已确认 ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} 已收到您的订单（共 ${count} 件商品）。`,
    ratingBtn: '评价服务',
    devShort: '开发者',
    logoutShort: '退出',
    barcodeOpening: '正在打开 Duluin 门店页面...',
    barcodeFailedTitle: '无法打开门店',
    postOrderSentBadge: (store) => `订单已成功发送至 ${store}`,
    postOrderWaitAsk: '门店正在为您备货中，欢迎在此为本次购物体验打分评价。',
    postOrderRedirectIn: (sec) => `${sec} 秒后跳转至评价页面...`,
    postOrderDoneTitle: '您的订单正在实时跟踪中，备货完成后系统将自动发送取货通知。',
    postOrderDoneRedirect: (sec) => `感谢您的宝贵评价 · ${sec} 秒后返回首页`,
    backHomeBtn: '返回首页',
    mainNavAria: '主导航',
    storeFallback: '门店',
    barcodeOfflineErr: '无法通过二维码加载门店，请检查您的网络连接。',
  },
  pt: {
    adCheckoutLabel: 'Anúncio Patrocinado · Resumo do Pedido',
    adCatalogLabel: 'Anúncio de Abertura do Catálogo',
    notifConfirmedTitle: (receipt) => `Pedido Confirmado ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} recebeu o seu pedido (${count} itens).`,
    ratingBtn: 'Avaliar',
    devShort: 'Programador',
    logoutShort: 'Sair',
    barcodeOpening: 'A abrir página da loja Duluin...',
    barcodeFailedTitle: 'Não Foi Possível Abrir a Loja',
    postOrderSentBadge: (store) => `Pedido Enviado para ${store}`,
    postOrderWaitAsk: 'Enquanto preparamos o seu pedido, avalie a sua experiência de compra.',
    postOrderRedirectIn: (sec) => `A abrir página de avaliação em ${sec}s...`,
    postOrderDoneTitle: 'O seu pedido está a ser monitorizado em tempo real e receberá alerta automático quando estiver pronto.',
    postOrderDoneRedirect: (sec) => `Obrigado pela avaliação · A voltar ao Início em ${sec}s`,
    backHomeBtn: 'Voltar ao Início',
    mainNavAria: 'Navegação Principal',
    storeFallback: 'Loja',
    barcodeOfflineErr: 'Falha ao carregar loja pelo código QR. Verifique a sua ligação à internet.',
  },
  ms: {
    adCheckoutLabel: 'Iklan Tajaan · Butiran Pesanan',
    adCatalogLabel: 'Iklan Pembuka Katalog Kedai',
    notifConfirmedTitle: (receipt) => `Pesanan Disahkan ${receipt}`,
    notifConfirmedBody: (store, count) => `${store} telah menerima pesanan anda (${count} item).`,
    ratingBtn: 'Penilaian',
    devShort: 'Pembangun',
    logoutShort: 'Log Keluar',
    barcodeOpening: 'Membuka halaman kedai Duluin...',
    barcodeFailedTitle: 'Kedai Tidak Dapat Dibuka',
    postOrderSentBadge: (store) => `Pesanan Berjaya Dihantar ke ${store}`,
    postOrderWaitAsk: 'Sementara pesanan anda disediakan, kongsikan penilaian pengalaman belanja di sini.',
    postOrderRedirectIn: (sec) => `Menuju ke halaman penilaian dalam ${sec} saat...`,
    postOrderDoneTitle: 'Pesanan anda dipantau secara masa nyata dan notifikasi sedia diambil akan muncul secara automatik.',
    postOrderDoneRedirect: (sec) => `Terima kasih atas penilaian anda · Kembali ke Laman Utama dalam ${sec} saat`,
    backHomeBtn: 'Kembali ke Laman Utama',
    mainNavAria: 'Navigasi Utama',
    storeFallback: 'Kedai',
    barcodeOfflineErr: 'Gagal memuatkan kedai daripada kod bar. Sila semak sambungan internet anda.',
  },
};

export default function App() {
  const { language, t, tr } = useI18n();
  const appCopy = APP_UI_COPY[language] || APP_UI_COPY.en;
  const appCopyRef = useRef(appCopy);
  appCopyRef.current = appCopy;
  const trRef = useRef(tr);
  trRef.current = tr;

  const isOnline = useOnlineStatus();
  const [barcodeRoute, setBarcodeRoute] = useState<StoreBarcodeRoute>(() => getInitialBarcodeRoute());
  const barcodeStoreId = barcodeRoute.storeId;
  const barcodeDirectCatalog = barcodeRoute.directCatalog;
  const isBarcodeConsumerMode = barcodeStoreId !== null;
  const savedStoreOnBoot = useMemo(() => getSavedStoreSession(), []);
  const savedConsumerOnBoot = useMemo(
    () => (savedStoreOnBoot ? null : getSavedConsumerSession()),
    [savedStoreOnBoot]
  );
  const savedDevOnBoot = useMemo(
    () => (savedStoreOnBoot || savedConsumerOnBoot ? null : getSavedDevSession()),
    [savedStoreOnBoot, savedConsumerOnBoot]
  );

  const [consumerAccount, setConsumerAccount] = useState<ConsumerAccount | null>(() =>
    barcodeStoreId === null && !savedStoreOnBoot && savedConsumerOnBoot
      ? savedConsumerOnBoot.consumer
      : null
  );

  const [view, setView] = useState<AppView>(() => {
    if (barcodeStoreId !== null) return 'landing';
    if (savedStoreOnBoot) return 'staff';
    if (savedConsumerOnBoot) return 'consumer_stores';
    if (savedDevOnBoot) return 'developer';
    return 'login';
  });

  const [selectedStore, setSelectedStore] = useState<StorePublicInfo | null>(() =>
    barcodeStoreId === null && savedStoreOnBoot ? normalizeStoreEntity(savedStoreOnBoot.store) : null
  );
  const [initialDevToken, setInitialDevToken] = useState<string | null>(() =>
    barcodeStoreId === null && savedDevOnBoot ? savedDevOnBoot.token : null
  );
  const [initialStaffAuth, setInitialStaffAuth] = useState<{
    store: StorePublicInfo;
    role: 'staff' | 'sprinter' | 'owner';
    token: string;
    staffAccount?: StoreStaffAccount;
  } | null>(() =>
    barcodeStoreId === null && savedStoreOnBoot
      ? {
          store: normalizeStoreEntity(savedStoreOnBoot.store),
          role: savedStoreOnBoot.role,
          token: savedStoreOnBoot.token,
          staffAccount: savedStoreOnBoot.staffAccount,
        }
      : null
  );
  const [initialOwnerAuth, setInitialOwnerAuth] = useState<{
    store: StorePublicInfo;
    token: string;
  } | null>(() =>
    barcodeStoreId === null && savedStoreOnBoot?.ownerToken
      ? {
          store: normalizeStoreEntity(savedStoreOnBoot.store),
          token: savedStoreOnBoot.ownerToken,
        }
      : null
  );
  const [pendingDeepLink, setPendingDeepLink] = useState<DuluinNotificationDeepLink | null>(() =>
    parseNotificationDeepLinkFromLocation()
  );

  const [loginNotice, setLoginNotice] = useState('');
  const [postLoginPermModal, setPostLoginPermModal] = useState<{
    open: boolean;
    roleContext: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
    token?: string | null;
    storeId?: number | null;
    phone?: string;
    trackedReceipts?: string[];
  } | null>(null);
  const [barcodeBootLoading, setBarcodeBootLoading] = useState<boolean>(isBarcodeConsumerMode);
  const [barcodeBootError, setBarcodeBootError] = useState('');

  const [homeAds, setHomeAds] = useState<HomeAdsPayload>(EMPTY_HOME_ADS);
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [customerOrderInfo, setCustomerOrderInfo] = useState<CustomerOrderInfo | null>(() =>
    barcodeStoreId === null && !savedStoreOnBoot && savedConsumerOnBoot
      ? {
          customerName: savedConsumerOnBoot.consumer.name,
          whatsappNumber: savedConsumerOnBoot.consumer.phone,
        }
      : null
  );
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState<SalesOrderRecord | null>(null);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');

  const [isPostOrderRatingFlow, setIsPostOrderRatingFlow] = useState(false);
  const [postOrderWaitSec, setPostOrderWaitSec] = useState(5);
  const [postOrderDoneSec, setPostOrderDoneSec] = useState(4);
  const [adInterstitial, setAdInterstitial] = useState<{
    open: boolean;
    videos: AdVideoRecord[];
    skipDelaySeconds: 5 | 10;
    contextLabel: string;
    mode: 'consumer_entry' | 'checkout_entry';
  } | null>(null);
  const adInterstitialRef = useRef(adInterstitial);
  adInterstitialRef.current = adInterstitial;
  const consumerEntryAdPlayedRef = useRef(false);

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
          // Offline fallback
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

  // Boot Barcode Consumer Mode (?b=<storeId>) or last cached store hint
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (barcodeStoreId !== null) {
        setBarcodeBootLoading(true);
        setBarcodeBootError('');
        try {
          let resolvedStore: StorePublicInfo | null = null;
          let resolvedFsBg = '';

          try {
            const res = await fetch(`/api/stores/${barcodeStoreId}`);
            const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
            if (res.ok && parsed.isJson && parsed.data?.store) {
              resolvedStore = parsed.data.store;
            }
          } catch {
            // Fall through to Firestore
          }

          if (!resolvedStore && isFirebaseConfigured) {
            const fsResult = await fetchStoreFromFirestore(barcodeStoreId);
            if (fsResult?.store) {
              resolvedStore = fsResult.store;
              resolvedFsBg = fsResult.customBackgroundUrl;
            }
          }

          if (!resolvedStore) {
            throw new Error('Toko dari barcode ini tidak ditemukan.');
          }

          const store = normalizeStoreEntity(resolvedStore);
          if (!store.isActive) {
            throw new Error(store.blockReason || 'Toko ini sedang dinonaktifkan sementara.');
          }
          if (!cancelled) {
            setSelectedStore(store);
          }

          try {
            let syncedFromServer = false;
            const prodRes = await fetch(`/api/products?storeId=${store.id}`);
            if (prodRes.ok) {
              const prodParsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(prodRes);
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
            // Continue with local cache
          }

          if (resolvedFsBg) {
            await saveDeviceCustomBackground(store.id, resolvedFsBg).catch(() => {});
            if (!cancelled) setCustomBackgroundUrl(resolvedFsBg);
          } else {
            await syncStoreBackground(store.id, true);
          }

          if (!cancelled && barcodeDirectCatalog) {
            setView('catalog');
          }
        } catch (err: unknown) {
          if (!cancelled) {
            const meta = await dataRepository.getDeviceMeta().catch(() => null);
            if (meta?.storeInfo && meta.storeInfo.id === barcodeStoreId) {
              setSelectedStore(normalizeStoreEntity(meta.storeInfo));
              await syncStoreBackground(meta.storeInfo.id, false);
              if (barcodeDirectCatalog) {
                setView('catalog');
              }
            } else {
              setBarcodeBootError(
                err instanceof Error
                  ? trRef.current(err.message)
                  : appCopyRef.current.barcodeOfflineErr
              );
            }
          }
        } finally {
          if (!cancelled) setBarcodeBootLoading(false);
        }
        return;
      }

      // Normal startup: refresh cached store metadata silently if bound
      const meta = await dataRepository.getDeviceMeta().catch(() => null);
      if (cancelled || !meta?.storeInfo) return;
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
        // Offline safe
      }
      if (!refreshedRemotely && isFirebaseConfigured) {
        const fsStore = await fetchStoreFromFirestore(meta.storeInfo.id);
        if (fsStore?.store) {
          resolvedStore = normalizeStoreEntity(fsStore.store);
          await dataRepository.refreshActiveStore(resolvedStore);
          if (fsStore.customBackgroundUrl) {
            await saveDeviceCustomBackground(resolvedStore.id, fsStore.customBackgroundUrl).catch(() => {});
          }
        }
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [barcodeStoreId, barcodeDirectCatalog, syncStoreBackground]);

  // Listen safely to WebView / Capacitor App Links so scanned store QR URLs open the catalog directly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let removeNativeListener: (() => void) | null = null;
    try {
      const cap = (
        window as unknown as {
          Capacitor?: {
            Plugins?: {
              App?: {
                addListener?: (
                  eventName: string,
                  cb: (data: { url?: string }) => void
                ) => Promise<{ remove?: () => void }> | { remove?: () => void };
              };
            };
          };
        }
      ).Capacitor;
      const appPlugin = cap?.Plugins?.App;
      if (appPlugin && typeof appPlugin.addListener === 'function') {
        const handleOrPromise = appPlugin.addListener('appUrlOpen', (event) => {
          const parsed = parseStoreBarcodeRoute(event?.url);
          if (parsed.storeId) {
            setBarcodeRoute({ ...parsed, directCatalog: true });
          }
        });
        if (handleOrPromise && typeof (handleOrPromise as Promise<{ remove?: () => void }>).then === 'function') {
          void (handleOrPromise as Promise<{ remove?: () => void }>)
            .then((h) => {
              removeNativeListener = typeof h?.remove === 'function' ? () => h.remove?.() : null;
            })
            .catch(() => {});
        } else if (handleOrPromise && typeof (handleOrPromise as { remove?: () => void }).remove === 'function') {
          removeNativeListener = () => (handleOrPromise as { remove?: () => void }).remove?.();
        }
      }
    } catch {
      // Safe fallback on standard web browsers
    }

    const handlePopState = () => {
      const parsed = parseStoreBarcodeRoute(window.location);
      if (parsed.storeId) {
        setBarcodeRoute(parsed);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      try {
        removeNativeListener?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const loadHomeAds = useCallback(async () => {
    try {
      const payload = await getHomeAdsForDevice(selectedStore, { preferServer: isOnline });
      setHomeAds(payload);
    } catch {
      setHomeAds(EMPTY_HOME_ADS);
    }
  }, [selectedStore, isOnline]);

  useEffect(() => {
    void loadHomeAds();
  }, [loadHomeAds]);

  useEffect(() => {
    if (isFirebaseConfigured) {
      void testConnection().catch(() => {});
    }
    return () => {
      revokeDeviceMediaUrls();
    };
  }, []);

  const activeVideoAds = useMemo(() => {
    const map = new Map<string, AdVideoRecord>();
    for (const v of [...homeAds.topVideos, ...homeAds.bottomVideos]) {
      map.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
    }
    return interleaveAdsFairlyByBrand(Array.from(map.values()));
  }, [homeAds.topVideos, homeAds.bottomVideos]);

  useEffect(() => {
    if (!selectedStore?.id) return;
    void syncStoreBackground(selectedStore.id, isBarcodeConsumerMode);
  }, [selectedStore?.id, isBarcodeConsumerMode, syncStoreBackground]);

  useEffect(() => {
    if (!selectedStore || !selectedStore.isActive) return;
    dataRepository.logActivity(selectedStore.id, sessionId, 'app_session_start', null, {}).catch(() => {});
  }, [selectedStore, sessionId]);

  useEffect(() => {
    if (!selectedStore) {
      setAlreadyRated(false);
      return;
    }
    dataRepository
      .hasSessionRatedApp(selectedStore.id, sessionId)
      .then(setAlreadyRated)
      .catch(() => {});
  }, [selectedStore, sessionId]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isBarcodeConsumerMode && selectedStore?.name) {
      document.title = `${selectedStore.name} — Duluin`;
    } else {
      document.title = `Duluin — ${t('app.subtitleTag')}`;
    }
  }, [isBarcodeConsumerMode, selectedStore?.name, t]);

  const refreshActiveStoreFromServer = useCallback(async () => {
    if (!selectedStore?.id) return;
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
      // Fallback to Firestore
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

  // Real-time Firestore onSnapshot + SSE sync per active store_id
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
      } else if (ev.topic === 'push_alert' && ev.payload && consumerAccount) {
        if (ev.payload.targetRole === 'consumer') {
          void triggerSystemNotification({
            dedupeKey: `sse-cons-${ev.at}-${ev.receiptNumber || ''}`,
            title: ev.payload.title || 'Duluin',
            body: ev.payload.body || '',
            tag: `duluin-sse-cons-${ev.receiptNumber || ev.at}`,
            data: ev.payload.data,
          });
        }
      }
    });

    if (!isFirebaseConfigured) return unsubscribeSse;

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
          prev.isOpen === normalized.isOpen &&
          prev.address === normalized.address &&
          prev.city === normalized.city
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
        if (remoteProducts.length > 0) {
          const byId = new Map<number, ProductRecord>();
          for (const rp of remoteProducts) {
            byId.set(rp.id, rp);
          }
          setCartItems((prev) => {
            if (prev.length === 0) return prev;
            let changed = false;
            const next = prev.map((item) => {
              const latest = byId.get(item.product.id);
              if (!latest) return item;
              if (
                latest.stockQty !== item.product.stockQty ||
                latest.storePrice !== item.product.storePrice ||
                latest.isActive !== item.product.isActive
              ) {
                changed = true;
                return { ...item, product: latest };
              }
              return item;
            });
            return changed ? next : prev;
          });
        }
        void dataRepository
          .syncProductsSnapshot(storeId, remoteProducts)
          .then(() => dispatchLocalStoreSync('products', storeId))
          .catch(() => {});
      }
    });

    const unsubOrders = subscribeStoreOrdersInFirestore(storeId, (remoteOrders) => {
      void dataRepository
        .syncOrdersSnapshot(storeId, remoteOrders)
        .then(() => dispatchLocalStoreSync('orders', storeId))
        .catch(() => {});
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
      unsubDevAds();
    };
  }, [selectedStore?.id, loadHomeAds, syncStoreBackground, refreshActiveStoreFromServer]);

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
      // Ignore update errors
    }
  }, [isOnline]);

  useEffect(() => {
    void checkAppUpdateFromFirestore();
  }, [checkAppUpdateFromFirestore]);

  const handleSelectConsumerStore = useCallback(
    async (store: StorePublicInfo) => {
      const normalized = normalizeStoreEntity(store);
      const bound = await dataRepository.bindActiveStore(normalized, { seedFromServerIfEmpty: false });
      consumerEntryAdPlayedRef.current = false;
      setSelectedStore(bound);
      setCartItems([]);
      setCustomerOrderInfo(
        consumerAccount
          ? {
              customerName: consumerAccount.name,
              whatsappNumber: consumerAccount.phone,
            }
          : null
      );
      setSessionId(createSessionId());
      setAlreadyRated(false);
      setIsPostOrderRatingFlow(false);
      setView(bound.isActive ? 'catalog' : 'landing');
    },
    [consumerAccount]
  );

  const openCheckoutWithAd = useCallback(() => {
    if (!selectedStore || !selectedStore.isActive) {
      setView('landing');
      return;
    }
    setIsPostOrderRatingFlow(false);
    setView('checkout');
    if (view !== 'checkout' && activeVideoAds.length > 0) {
      const fairVideos = buildFairRandomVideoPlaylist(
        activeVideoAds,
        `video_${selectedStore.id}`
      );
      setAdInterstitial({
        open: true,
        videos: fairVideos,
        skipDelaySeconds: 5,
        contextLabel: appCopy.adCheckoutLabel,
        mode: 'checkout_entry',
      });
    }
  }, [activeVideoAds, appCopy.adCheckoutLabel, selectedStore, view]);

  const handleBuyProduct = (product: ProductRecord) => {
    const availableStock = Math.max(0, Math.round(Number(product.stockQty) || 0));
    if (availableStock <= 0) return;
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, product, quantity: Math.min(availableStock, item.quantity + 1) }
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
          const availableStock = Math.max(0, Math.round(Number(item.product.stockQty) || 0));
          if (delta > 0 && availableStock <= 0) return item;
          const maxQty = Math.max(1, availableStock);
          return { ...item, quantity: Math.min(maxQty, item.quantity + delta) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: number) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleResetKioskSession = useCallback(() => {
    consumerEntryAdPlayedRef.current = false;
    setSessionId(createSessionId());
    setCartItems([]);
    setCustomerOrderInfo(
      consumerAccount
        ? { customerName: consumerAccount.name, whatsappNumber: consumerAccount.phone }
        : null
    );
    setAlreadyRated(false);
    setIsPostOrderRatingFlow(false);
    setView(consumerAccount && !isBarcodeConsumerMode ? 'consumer_stores' : 'landing');
  }, [consumerAccount, isBarcodeConsumerMode]);

  const handleOrderSubmitted = useCallback(
    (order: SalesOrderRecord) => {
      const targetStoreId = selectedStore?.id || order.storeId;
      saveTrackedConsumerReceipt({
        storeId: targetStoreId,
        storeName: selectedStore?.name,
        receiptNumber: order.receiptNumber,
        whatsappNumber: order.whatsappNumber,
        createdAt: order.createdAt,
      });
      setLastSubmittedOrder(order);
      setCartItems([]);
      setCustomerOrderInfo(null);
      setIsPostOrderRatingFlow(true);
      if (alreadyRated) {
        setSessionId(createSessionId());
        setAlreadyRated(false);
      }
      if (targetStoreId) {
        dispatchLocalStoreSync('orders', targetStoreId, order.receiptNumber);
      }
      const savedCons = getSavedConsumerSession();
      void syncPushSubscriptionWithServer({
        role: 'consumer',
        token: savedCons?.token,
        storeId: targetStoreId,
        phone: consumerAccount?.phone || order.whatsappNumber,
        trackedReceipts: getTrackedConsumerReceipts().map((r) => r.receiptNumber),
      });
      void registerDevicePushToken({
        role: 'consumer',
        userId: consumerAccount?.phone || order.whatsappNumber || 'consumer',
        outletId: String(targetStoreId),
        storeId: targetStoreId,
        phone: consumerAccount?.phone || order.whatsappNumber,
        token: savedCons?.token,
      });
      void triggerSystemNotification({
        dedupeKey: `consumer-${order.receiptNumber}-incoming`,
        title: appCopyRef.current.notifConfirmedTitle(
          getOrderDisplayNumber(order, selectedStore?.name)
        ),
        body: appCopyRef.current.notifConfirmedBody(
          selectedStore?.name || appCopyRef.current.storeFallback,
          order.items.length
        ),
        tag: `duluin-confirmed-${order.receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId: targetStoreId,
          receiptNumber: order.receiptNumber,
          status: 'incoming',
        },
      });
      setPostOrderWaitSec(5);
      setView('post_order_wait');
    },
    [alreadyRated, consumerAccount?.phone, selectedStore?.id, selectedStore?.name]
  );

  const openConsumerMenuWithAd = useCallback(() => {
    if (!selectedStore || !selectedStore.isActive) {
      setView('landing');
      return;
    }
    setIsPostOrderRatingFlow(false);
    const isEnteringFromHome = view === 'landing' || view === 'staff' || view === 'login';
    if (
      isEnteringFromHome &&
      !consumerEntryAdPlayedRef.current &&
      activeVideoAds.length > 0
    ) {
      consumerEntryAdPlayedRef.current = true;
      const fairVideos = buildFairRandomVideoPlaylist(
        activeVideoAds,
        `video_${selectedStore.id}`
      );
      setAdInterstitial({
        open: true,
        videos: fairVideos,
        skipDelaySeconds: 5,
        contextLabel: appCopy.adCatalogLabel,
        mode: 'consumer_entry',
      });
      return;
    }
    setView('catalog');
  }, [activeVideoAds, appCopy.adCatalogLabel, selectedStore, view]);

  const handleAdInterstitialComplete = useCallback(() => {
    const current = adInterstitialRef.current;
    if (!current) return;
    adInterstitialRef.current = null;
    setAdInterstitial(null);
    if (current.mode === 'consumer_entry') {
      setView('catalog');
    } else if (current.mode === 'checkout_entry') {
      setView('checkout');
    }
  }, []);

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

  // Route guard
  useEffect(() => {
    if (isBarcodeConsumerMode && (view === 'login' || view === 'consumer_stores' || view === 'staff' || view === 'developer')) {
      setView('landing');
      return;
    }
    if (view === 'consumer_stores' && !consumerAccount) {
      setView('login');
      return;
    }
    if (
      (view === 'catalog' || view === 'checkout' || view === 'rating') &&
      (!selectedStore || !selectedStore.isActive)
    ) {
      setView(selectedStore || isBarcodeConsumerMode ? 'landing' : 'login');
      return;
    }
    if ((view === 'post_order_wait' || view === 'post_order_done') && !selectedStore) {
      setView(isBarcodeConsumerMode ? 'landing' : 'login');
    }
  }, [isBarcodeConsumerMode, view, consumerAccount, selectedStore]);

  const handleLogoutToLogin = useCallback(
    (noticeText = '') => {
      consumerEntryAdPlayedRef.current = false;
      adInterstitialRef.current = null;
      setAdInterstitial(null);
      void unsubscribeCurrentPushDevice();
      void revokeDevicePushToken();
      clearAllSavedSessions();
      setPostLoginPermModal(null);
      setConsumerAccount(null);
      setCartItems([]);
      setCustomerOrderInfo(null);
      setInitialDevToken(null);
      setInitialStaffAuth(null);
      setInitialOwnerAuth(null);
      setSelectedStore(null);
      setCustomBackgroundUrl('');
      setPendingDeepLink(null);
      setLoginNotice(noticeText);
      setView('login');
    },
    []
  );

  const openRegisterPermissionsOnceIfNeeded = useCallback(
    async (ctx: {
      roleContext: 'consumer';
      token?: string | null;
      storeId?: number | null;
      phone?: string;
      trackedReceipts?: string[];
    }) => {
      if (hasShownRegisterPermissionPromptOnce()) {
        return;
      }
      const snaps = await inspectAllDevicePermissions({ includeBluetooth: true });
      if (shouldPromptPostLoginPermissions(snaps, 'consumer')) {
        markRegisterPermissionPromptShownOnce(false);
        setPostLoginPermModal({ open: true, ...ctx });
      } else {
        dismissRegisterPermissionPromptForever(true);
      }
    },
    []
  );

  // Silent session validation & refresh on boot, online reconnect, and app foreground return
  useEffect(() => {
    if (isBarcodeConsumerMode) return;
    let active = true;

    const runSessionCheck = async () => {
      const storedStore = getSavedStoreSession();
      const storedConsumer = storedStore ? null : getSavedConsumerSession();
      const storedDev = storedStore || storedConsumer ? null : getSavedDevSession();
      if (!storedStore && !storedConsumer && !storedDev) return;

      const result = await validatePersistedSession({
        kind: storedStore ? 'store' : storedConsumer ? 'consumer' : 'developer',
        isOnline,
      });
      if (!active) return;

      if (result.status === 'invalid') {
        handleLogoutToLogin(result.message);
        return;
      }

      if (result.status === 'valid') {
        if (result.storeSession) {
          const normalized = normalizeStoreEntity(result.storeSession.store);
          await dataRepository.bindActiveStore(normalized, { seedFromServerIfEmpty: false });
          if (!active) return;
          setSelectedStore(normalized);
          setInitialStaffAuth({
            store: normalized,
            role: result.storeSession.role,
            token: result.storeSession.token,
            staffAccount: result.storeSession.staffAccount,
          });
          setInitialOwnerAuth(
            result.storeSession.ownerToken
              ? { store: normalized, token: result.storeSession.ownerToken }
              : null
          );
          void syncPushSubscriptionWithServer({
            role: result.storeSession.role,
            token: result.storeSession.token,
            storeId: normalized.id,
          });
          void registerDevicePushToken({
            role: result.storeSession.role,
            userId: result.storeSession.staffAccount?.userId || normalized.userId,
            outletId: String(normalized.id),
            storeId: normalized.id,
            token: result.storeSession.token,
          });
        } else if (result.consumerSession) {
          setConsumerAccount(result.consumerSession.consumer);
          void syncPushSubscriptionWithServer({
            role: 'consumer',
            token: result.consumerSession.token,
            phone: result.consumerSession.consumer.phone,
            trackedReceipts: getTrackedConsumerReceipts().map((r) => r.receiptNumber),
          });
          void registerDevicePushToken({
            role: 'consumer',
            userId: result.consumerSession.consumer.phone,
            phone: result.consumerSession.consumer.phone,
            token: result.consumerSession.token,
          });
        } else if (result.devSession) {
          setInitialDevToken(result.devSession.token);
          void syncPushSubscriptionWithServer({
            role: 'developer',
            token: result.devSession.token,
          });
          void registerDevicePushToken({
            role: 'developer',
            userId: 'developer',
            token: result.devSession.token,
          });
        }
      }
    };

    void runSessionCheck();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runSessionCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [handleLogoutToLogin, isBarcodeConsumerMode, isOnline]);

  // Listen to Service Worker notification clicks, foreground FCM, and cross-tab push broadcasts
  useEffect(() => {
    clearNotificationDeepLinkFromUrl();
    const unsubLinks = subscribeNotificationDeepLinks((payload) => {
      setPendingDeepLink(payload);
    });
    const unsubFg = subscribeForegroundFcmMessages((msg) => {
      const receipt = msg.data?.receiptNumber || '';
      void triggerSystemNotification({
        dedupeKey: `fg-fcm-${Date.now()}-${receipt}`,
        title: msg.title,
        body: msg.body,
        tag: `duluin-fcm-${receipt || Date.now()}`,
        data: msg.data
          ? {
              targetRole: msg.data.targetRole as
                | 'consumer'
                | 'staff'
                | 'sprinter'
                | 'owner'
                | 'developer'
                | undefined,
              storeId: msg.data.storeId ? Number(msg.data.storeId) : undefined,
              receiptNumber: receipt || undefined,
              status: msg.data.status,
              url: msg.data.url,
            }
          : undefined,
      });
    });
    const unsubConsumerBc = consumerAccount
      ? subscribeLocalPushBroadcasts({
          role: 'consumer',
          storeId: selectedStore?.id,
          phone: consumerAccount.phone,
        })
      : () => {};
    return () => {
      unsubLinks();
      unsubFg();
      unsubConsumerBc();
    };
  }, [consumerAccount, selectedStore?.id]);

  // Apply notification click deep link cleanly to current authenticated role
  useEffect(() => {
    if (!pendingDeepLink) return;

    if (isBarcodeConsumerMode) {
      setView('landing');
      return;
    }

    const storedStore = getSavedStoreSession();
    const storedConsumer = getSavedConsumerSession();
    const storedDev = getSavedDevSession();

    if (
      pendingDeepLink.targetRole === 'developer' &&
      (storedDev || initialDevToken || view === 'developer')
    ) {
      setView('developer');
      return;
    }

    if (
      (pendingDeepLink.targetRole === 'staff' ||
        pendingDeepLink.targetRole === 'sprinter' ||
        pendingDeepLink.targetRole === 'owner') &&
      (storedStore || view === 'staff')
    ) {
      setView('staff');
      return;
    }

    if (pendingDeepLink.targetRole === 'consumer' && (consumerAccount || storedConsumer)) {
      if (
        pendingDeepLink.storeId &&
        selectedStore &&
        selectedStore.id === pendingDeepLink.storeId &&
        view === 'landing'
      ) {
        return;
      }
      setView('consumer_stores');
      return;
    }

    // Clear unactionable deep link if user is logged out
    if (
      !storedStore &&
      !storedConsumer &&
      !storedDev &&
      !consumerAccount &&
      !initialDevToken &&
      view === 'login'
    ) {
      setPendingDeepLink(null);
    }
  }, [consumerAccount, initialDevToken, isBarcodeConsumerMode, pendingDeepLink, selectedStore, view]);

  const handleDevFocusConsumed = useCallback(() => {
    setPendingDeepLink(null);
  }, []);

  const handleDevBackHome = useCallback(() => {
    if (selectedStore) setView('landing');
    else if (consumerAccount) setView('consumer_stores');
    else setView('login');
  }, [consumerAccount, selectedStore]);

  const handleDevLogout = useCallback(() => {
    handleLogoutToLogin();
  }, [handleLogoutToLogin]);

  const handleDevStoresChanged = useCallback(
    async (newlyRegisteredStore?: StorePublicInfo) => {
      if (newlyRegisteredStore) {
        if (
          !selectedStore ||
          !selectedStore.isRegistered ||
          selectedStore.id === newlyRegisteredStore.id
        ) {
          const bound = await dataRepository.bindActiveStore(newlyRegisteredStore, {
            seedFromServerIfEmpty: false,
          });
          setSelectedStore(bound);
          if (!selectedStore || selectedStore.id !== bound.id) {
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
            active = list.find((s) => s.isRegistered && s.isActive);
          }
          if (!active && isFirebaseConfigured) {
            const fsStores = await listStoresFromFirestore();
            active = fsStores.find((s) => s.isRegistered && s.isActive);
          }
          if (active) {
            const bound = await dataRepository.bindActiveStore(active, {
              seedFromServerIfEmpty: false,
            });
            setSelectedStore(bound);
          }
        } catch {
          // Offline safe
        }
      }
    },
    [refreshActiveStoreFromServer, selectedStore]
  );

  const handleDevAppVersionUpdated = useCallback(() => {
    setDismissedUpdateVersionCode(null);
    void checkAppUpdateFromFirestore();
  }, [checkAppUpdateFromFirestore]);

  const showTopHeader =
    view !== 'login' && view !== 'consumer_stores' && view !== 'staff';
  const showBottomNav =
    view !== 'login' &&
    view !== 'consumer_stores' &&
    view !== 'staff' &&
    view !== 'developer' &&
    view !== 'post_order_wait' &&
    view !== 'post_order_done' &&
    !(isBarcodeConsumerMode && (barcodeBootLoading || Boolean(barcodeBootError)));

  return (
    <div className="relative min-h-screen flex flex-col text-[#1E293B] overflow-x-clip">
      {view === 'staff' ? (
        <div className="fixed inset-0 -z-10 pointer-events-none bg-[#FFFFFF]" aria-hidden="true" />
      ) : customBackgroundUrl ? (
        <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
          <img src={customBackgroundUrl} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-white/65 backdrop-blur-[1px]" />
        </div>
      ) : (
        <DuluinBackdrop />
      )}

      {showTopHeader && (
        <header className="sticky top-0 z-30 bg-[#FCFBF9]/95 backdrop-blur-md border-b border-[#E5DFD6] shadow-[0_6px_22px_rgba(30,27,24,0.06)] text-[#1E293B]">
          <div className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 min-h-[54px] sm:min-h-[60px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2.5 gap-y-1.5">
            <button
              type="button"
              onClick={() => {
                consumerEntryAdPlayedRef.current = false;
                setIsPostOrderRatingFlow(false);
                if (consumerAccount && !isBarcodeConsumerMode) setView('consumer_stores');
                else if (selectedStore) setView('landing');
                else setView('login');
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer min-w-[172px] flex-1 md:flex-none"
            >
              <DuluinLogoMark className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="block font-display text-sm sm:text-xl font-extrabold tracking-tight text-[#1E293B] leading-tight truncate">
                  {isBarcodeConsumerMode && selectedStore?.name ? selectedStore.name : 'Duluin'}
                </span>
                <span className="block text-[10px] sm:text-xs font-semibold text-[#57534E] leading-snug truncate">
                  {t('app.subtitleTag')}
                </span>
              </div>
            </button>

            <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 ml-auto">
              <LanguageSwitcher />
              <div className="hidden sm:block">
                <PWAInstallButton />
              </div>

              {selectedStore && (
                <button
                  type="button"
                  onClick={() => {
                    if (view === 'catalog') {
                      setIsPostOrderRatingFlow(false);
                      setView('rating');
                    } else {
                      openConsumerMenuWithAd();
                    }
                  }}
                  className="btn-pastel-spring min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white shadow-xs text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <PastelBagHeartIcon className="w-4 h-4 sm:w-4 sm:h-4 shrink-0" />
                  <span>{view === 'catalog' ? appCopy.ratingBtn : t('app.headerShopBtn')}</span>
                </button>
              )}

              {!isBarcodeConsumerMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setView('developer')}
                    className={`inline-flex items-center justify-center gap-1 min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer px-2 sm:px-3 py-1.5 rounded-xl border ${
                      view === 'developer'
                        ? 'text-[#9E1B24] bg-[#F9ECEC] border-[#DFB9BC]'
                        : 'text-[#57534E] bg-[#F6F3EE] border-[#E5DFD6] hover:text-[#1E293B] hover:bg-[#EFECE6]'
                    }`}
                    title={t('app.headerAdminTooltip')}
                    aria-label={t('app.headerAdminTooltip')}
                  >
                    <Lock className="w-3.5 h-3.5" strokeWidth={2} />
                    <span className="hidden lg:inline">{appCopy.devShort}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLogoutToLogin()}
                    className="inline-flex items-center justify-center gap-1 min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] text-xs font-bold text-[#7F151C] bg-[#F9ECEC] border border-[#E5DFD6] hover:bg-[#F3D8DA] transition-colors whitespace-nowrap cursor-pointer px-2 sm:px-3 py-1.5 rounded-xl"
                    title={t('app.headerLogoutTooltip')}
                    aria-label={appCopy.logoutShort}
                  >
                    <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
                    <span className="hidden lg:inline">{appCopy.logoutShort}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      {!isOnline && (
        <div
          role="status"
          className="relative z-20 bg-[#FEF3C7] border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-[#1E293B] flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-700" />
          <span>{t('app.offlineBanner')}</span>
        </div>
      )}

      <div
        className={`relative z-10 flex-1 ${
          showBottomNav
            ? 'pb-28 sm:pb-32'
            : view === 'login' || view === 'consumer_stores' || view === 'staff'
              ? ''
              : 'pb-14'
        }`}
      >
        {view === 'login' && !isBarcodeConsumerMode && (
          <RoleErrorBoundary roleLabel="Beranda Awal">
            <InitialLoginView
              isOnline={isOnline}
              sessionNotice={loginNotice}
              onClearSessionNotice={() => setLoginNotice('')}
              onConsumerLoginSuccess={(consumer, _token, meta) => {
                setConsumerAccount(consumer);
                setSelectedStore(null);
                setInitialStaffAuth(null);
                setInitialOwnerAuth(null);
                setInitialDevToken(null);
                setCartItems([]);
                setCustomerOrderInfo({
                  customerName: consumer.name,
                  whatsappNumber: consumer.phone,
                });
                setLoginNotice('');
                setView('consumer_stores');
                const savedCons = getSavedConsumerSession();
                const tracked = getTrackedConsumerReceipts().map((r) => r.receiptNumber);
                void syncPushSubscriptionWithServer({
                  role: 'consumer',
                  token: savedCons?.token,
                  phone: consumer.phone,
                  trackedReceipts: tracked,
                });
                void registerDevicePushToken({
                  role: 'consumer',
                  userId: consumer.phone,
                  phone: consumer.phone,
                  token: savedCons?.token,
                });
                if (meta?.isNewRegistration) {
                  void openRegisterPermissionsOnceIfNeeded({
                    roleContext: 'consumer',
                    token: savedCons?.token,
                    phone: consumer.phone,
                    trackedReceipts: tracked,
                  });
                }
              }}
              onStoreLoginSuccess={async (store, role, token, staffAccount) => {
                const normalizedStore = normalizeStoreEntity(store);
                await dataRepository.bindActiveStore(normalizedStore, { seedFromServerIfEmpty: false });
                setConsumerAccount(null);
                setSelectedStore(normalizedStore);
                setCartItems([]);
                setCustomerOrderInfo(null);
                setSessionId(createSessionId());
                setAlreadyRated(false);
                setLoginNotice('');
                setInitialDevToken(null);
                setInitialStaffAuth({ store: normalizedStore, role, token, staffAccount });
                setInitialOwnerAuth(
                  role === 'owner' && token ? { store: normalizedStore, token } : null
                );
                setView('staff');
                void syncPushSubscriptionWithServer({
                  role,
                  token,
                  storeId: normalizedStore.id,
                });
                void registerDevicePushToken({
                  role,
                  userId: staffAccount?.userId || normalizedStore.userId,
                  outletId: String(normalizedStore.id),
                  storeId: normalizedStore.id,
                  token,
                });
              }}
              onDeveloperLoginSuccess={(token) => {
                setConsumerAccount(null);
                setSelectedStore(null);
                setInitialDevToken(token);
                setInitialStaffAuth(null);
                setInitialOwnerAuth(null);
                setLoginNotice('');
                setView('developer');
                void syncPushSubscriptionWithServer({
                  role: 'developer',
                  token,
                });
                void registerDevicePushToken({
                  role: 'developer',
                  userId: 'developer',
                  token,
                });
              }}
            />
          </RoleErrorBoundary>
        )}

        {view === 'consumer_stores' && consumerAccount && !isBarcodeConsumerMode && (
          <RoleErrorBoundary
            roleLabel="Beranda Konsumen"
            onBackHome={() => handleLogoutToLogin()}
          >
            <ConsumerStoreSelectorView
              consumer={consumerAccount}
              isOnline={isOnline}
              focusReceiptNumber={pendingDeepLink?.receiptNumber}
              onSelectStore={(store) => {
                setPendingDeepLink(null);
                void handleSelectConsumerStore(store);
              }}
              onLogout={() => handleLogoutToLogin()}
            />
          </RoleErrorBoundary>
        )}

        {isBarcodeConsumerMode && barcodeBootLoading && (
          <main className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
            <div className="bg-white/90 rounded-3xl border border-sky-200 p-6 shadow-md space-y-3">
              <Loader2 className="w-8 h-8 text-[#0284C7] animate-spin mx-auto" />
              <p className="text-sm font-bold text-[#1E293B]">{appCopy.barcodeOpening}</p>
            </div>
          </main>
        )}

        {isBarcodeConsumerMode && !barcodeBootLoading && barcodeBootError && (
          <main className="max-w-md mx-auto px-4 py-16">
            <div className="bg-white rounded-3xl border border-rose-200 p-6 text-center space-y-3 shadow-md">
              <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
              <h1 className="font-display text-lg font-bold text-[#1E293B]">
                {appCopy.barcodeFailedTitle}
              </h1>
              <p className="text-sm text-[#475569]">{tr(barcodeBootError)}</p>
            </div>
          </main>
        )}

        {view === 'landing' && (!isBarcodeConsumerMode || (!barcodeBootLoading && !barcodeBootError)) && (
          <RoleErrorBoundary
            roleLabel="Halaman Toko Konsumen"
            onBackHome={() =>
              setView(consumerAccount && !isBarcodeConsumerMode ? 'consumer_stores' : 'login')
            }
          >
            <LandingView
              selectedStore={selectedStore}
              homeAds={homeAds}
              isBarcodeConsumerMode={isBarcodeConsumerMode}
              sessionId={sessionId}
              whatsappNumber={consumerAccount?.phone || customerOrderInfo?.whatsappNumber}
              onSelectConsumer={openConsumerMenuWithAd}
              onSelectStaff={() => {
                if (!selectedStore || !selectedStore.isActive) return;
                setView('staff');
              }}
              onBackToStoreSelector={
                consumerAccount && !isBarcodeConsumerMode
                  ? () => setView('consumer_stores')
                  : undefined
              }
            />
          </RoleErrorBoundary>
        )}

        {view === 'catalog' && selectedStore && selectedStore.isActive && (
          <RoleErrorBoundary
            roleLabel="Katalog Belanja Konsumen"
            onBackHome={() =>
              setView(consumerAccount && !isBarcodeConsumerMode ? 'consumer_stores' : 'landing')
            }
          >
            <ConsumerCatalogView
              store={selectedStore}
              sessionId={sessionId}
              isBarcodeConsumerMode={isBarcodeConsumerMode}
              cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              onBuyProduct={handleBuyProduct}
              onOpenCheckout={openCheckoutWithAd}
              onOpenRating={() => {
                setIsPostOrderRatingFlow(false);
                setView('rating');
              }}
              onBackHome={() =>
                setView(consumerAccount && !isBarcodeConsumerMode ? 'consumer_stores' : 'landing')
              }
            />
          </RoleErrorBoundary>
        )}

        {view === 'checkout' && selectedStore && selectedStore.isActive && (
          <RoleErrorBoundary
            roleLabel="Checkout Konsumen"
            onBackHome={() => setView('catalog')}
          >
            <CheckoutReceiptView
              store={selectedStore}
              sessionId={sessionId}
              cartItems={cartItems}
              customerInfo={customerOrderInfo}
              onSaveCustomerInfo={setCustomerOrderInfo}
              onUpdateQuantity={handleUpdateCartQuantity}
              onRemoveItem={handleRemoveCartItem}
              onAddMoreProducts={() => setView('catalog')}
              onOrderSubmitted={handleOrderSubmitted}
            />
          </RoleErrorBoundary>
        )}

        {view === 'post_order_wait' && selectedStore && (
          <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-5">
            <section className="animate-pastel-enter rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-10 shadow-xl text-center space-y-5">
              <DuluinLogoMark className="w-16 h-16 sm:w-20 sm:h-20 mx-auto" />
              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{appCopy.postOrderSentBadge(selectedStore.name)}</span>
                </p>
                <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#1E293B] leading-snug max-w-lg mx-auto">
                  {appCopy.postOrderWaitAsk}
                </h1>
              </div>

              <div className="flex flex-col items-center gap-2.5">
                <div
                  role="timer"
                  aria-live="polite"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FDE68A] to-[#FDE047] border border-amber-300 shadow-md flex items-center justify-center"
                >
                  <span className="font-display text-3xl sm:text-4xl font-black text-[#1E293B] tabular-nums">
                    {postOrderWaitSec}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#475569] font-semibold">
                  {appCopy.postOrderRedirectIn(postOrderWaitSec)}
                </p>
              </div>
            </section>

            <ConsumerOrderTrackerSection
              storeId={selectedStore.id}
              storeName={selectedStore.name}
              sessionId={sessionId}
              whatsappNumber={consumerAccount?.phone || lastSubmittedOrder?.whatsappNumber}
              focusReceiptNumber={lastSubmittedOrder?.receiptNumber}
              compact={true}
            />
          </main>
        )}

        {view === 'rating' && selectedStore && selectedStore.isActive && (
          <RoleErrorBoundary
            roleLabel="Penilaian Konsumen"
            onBackHome={() => setView('catalog')}
          >
            <RatingView
              storeId={selectedStore.id}
              storeName={selectedStore.name}
              sessionId={sessionId}
              alreadyRated={alreadyRated}
              isPostOrderFlow={isPostOrderRatingFlow}
              onRatedSuccess={() => {
                setAlreadyRated(true);
                dispatchLocalStoreSync('ratings', selectedStore.id);
              }}
              onPostOrderComplete={() => {
                setIsPostOrderRatingFlow(false);
                setPostOrderDoneSec(8);
                setView('post_order_done');
              }}
              onBackToCatalog={() => {
                setIsPostOrderRatingFlow(false);
                setView('catalog');
              }}
              onResetKioskSession={handleResetKioskSession}
            />
          </RoleErrorBoundary>
        )}

        {view === 'post_order_done' && selectedStore && (
          <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-5">
            <section className="animate-pastel-enter rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-10 shadow-xl text-center space-y-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-b from-[#E0F2FE] to-[#A7F3D0] border border-sky-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-[#059669]" />
              </div>

              <div className="space-y-2.5">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] leading-snug max-w-lg mx-auto">
                  {appCopy.postOrderDoneTitle}
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] tabular-nums">
                  {appCopy.postOrderDoneRedirect(postOrderDoneSec)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetKioskSession}
                className="btn-pastel-spring min-h-[48px] px-7 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>{appCopy.backHomeBtn}</span>
              </button>
            </section>

            <ConsumerOrderTrackerSection
              storeId={selectedStore.id}
              storeName={selectedStore.name}
              sessionId={sessionId}
              whatsappNumber={consumerAccount?.phone || lastSubmittedOrder?.whatsappNumber}
              focusReceiptNumber={lastSubmittedOrder?.receiptNumber}
              compact={true}
            />
          </main>
        )}

        {homeAds.banners.length > 0 &&
          selectedStore &&
          selectedStore.isActive &&
          (view === 'catalog' || view === 'checkout' || view === 'rating') && (
            <div className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 mt-2 pb-12">
              <HomeAdBannerBar banners={homeAds.banners} storeId={selectedStore?.id} />
            </div>
          )}

        {view === 'staff' && !isBarcodeConsumerMode && (
          <RoleErrorBoundary
            roleLabel="Portal Toko"
            onBackHome={() => handleLogoutToLogin()}
          >
            <StaffPortalView
              selectedStore={selectedStore}
              initialStaffAuth={initialStaffAuth}
              initialOwnerAuth={initialOwnerAuth}
              focusReceiptNumber={pendingDeepLink?.receiptNumber}
              onFocusReceiptConsumed={() => setPendingDeepLink(null)}
              onClearInitialAuth={() => {
                setInitialStaffAuth(null);
                setInitialOwnerAuth(null);
              }}
              onBackHome={() => {
                handleLogoutToLogin();
              }}
              onLogoutToLogin={(msg) => {
                handleLogoutToLogin(msg || '');
              }}
              onStoreAuthenticated={(store) => {
                setSelectedStore(store);
                setCartItems([]);
                setCustomerOrderInfo(null);
                setSessionId(createSessionId());
                setAlreadyRated(false);
              }}
              onBackgroundChanged={setCustomBackgroundUrl}
            />
          </RoleErrorBoundary>
        )}

        {view === 'developer' && !isBarcodeConsumerMode && (
          <DeveloperPortalErrorBoundary onBackHome={handleDevBackHome}>
            <DeveloperPortalView
              initialDevToken={initialDevToken}
              focusTab={
                pendingDeepLink?.targetRole === 'developer' &&
                (pendingDeepLink.tab === 'pelanggan' ||
                  pendingDeepLink.tab === 'tagihan' ||
                  pendingDeepLink.tab === 'kategori' ||
                  pendingDeepLink.tab === 'iklan' ||
                  pendingDeepLink.tab === 'info' ||
                  pendingDeepLink.tab === 'hapus')
                  ? (pendingDeepLink.tab as DevTab)
                  : null
              }
              focusStoreId={
                pendingDeepLink?.targetRole === 'developer' ? pendingDeepLink.storeId || null : null
              }
              onFocusConsumed={handleDevFocusConsumed}
              isOnline={isOnline}
              onBackHome={handleDevBackHome}
              onLogoutDeveloper={handleDevLogout}
              onStoresChanged={handleDevStoresChanged}
              onAdsChanged={loadHomeAds}
              onAppVersionUpdated={handleDevAppVersionUpdated}
            />
          </DeveloperPortalErrorBoundary>
        )}
      </div>

      {showBottomNav && (
        <nav
          aria-label={appCopy.mainNavAria}
          className="fixed inset-x-0 bottom-0 z-40 bg-[#FCFBF9]/95 backdrop-blur-lg border-t border-[#E5DFD6] shadow-[0_-6px_22px_rgba(30,27,24,0.08)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="max-w-md mx-auto px-4 min-h-[58px] sm:min-h-[62px] py-1.5 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                consumerEntryAdPlayedRef.current = false;
                setIsPostOrderRatingFlow(false);
                if (consumerAccount && !isBarcodeConsumerMode) setView('consumer_stores');
                else if (selectedStore) setView('landing');
                else setView('login');
              }}
              className={`min-w-[144px] sm:min-w-[180px] min-h-[44px] px-6 py-1.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
                view === 'landing'
                  ? 'bg-[#F9ECEC] text-[#9E1B24] font-extrabold shadow-xs border border-[#E5DFD6]'
                  : 'text-[#57534E] hover:text-[#7F151C] hover:bg-[#EFECE6]/70 font-semibold border border-transparent'
              }`}
            >
              <Home className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span className="text-xs sm:text-sm leading-tight text-center">{t('app.navHome')}</span>
            </button>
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

      {availableAppUpdate &&
        (availableAppUpdate.force_update ||
          dismissedUpdateVersionCode !== availableAppUpdate.version_code) && (
          <AppUpdateModal
            open={true}
            versionInfo={availableAppUpdate}
            currentVersion={CURRENT_APP_VERSION}
            currentVersionCode={CURRENT_APP_VERSION_CODE}
            onDismissLater={() => setDismissedUpdateVersionCode(availableAppUpdate.version_code)}
          />
        )}
      {postLoginPermModal?.open && (
        <DevicePermissionsModal
          open={postLoginPermModal.open}
          roleContext={postLoginPermModal.roleContext}
          token={postLoginPermModal.token}
          storeId={postLoginPermModal.storeId}
          phone={postLoginPermModal.phone}
          trackedReceipts={postLoginPermModal.trackedReceipts}
          onClose={() => {
            dismissRegisterPermissionPromptForever(true);
            setPostLoginPermModal(null);
          }}
        />
      )}
    </div>
  );
}
