import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Crosshair,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  formatDistanceLabel,
  haversineDistanceKm,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  subscribeDeveloperAdsInFirestore,
  subscribeStoresInFirestore,
} from '../services/firestoreSync';
import {
  checkGeolocationPermissionState,
  getCachedGpsCoords,
  saveCachedGpsCoords,
} from '../services/permissionsService';
import { getAllDeveloperBannersForConsumer } from '../storage/deviceStoreDb';
import type {
  AdBannerRecord,
  BusinessCategoryRecord,
  ConsumerAccount,
  StorePublicInfo,
} from '../types';
import {
  doesDeveloperAdMatchConsumerContext,
  interleaveAdsFairlyByBrand,
  isSafeAdBannerUrl,
  resolveRecordBrandKey,
} from '../utils/adBrandUtils';
import {
  STORE_SYNC_WINDOW_EVENT,
  subscribeToPublicStoresEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { getTrackedConsumerReceipts } from '../storage/consumerTracker';
import { ConsumerOrderTrackerSection } from './ConsumerOrderTrackerSection';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark } from './MockupIcons';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';

interface ConsumerStoreSelectorViewProps {
  consumer: ConsumerAccount;
  isOnline: boolean;
  selectedStore?: StorePublicInfo | null;
  focusReceiptNumber?: string;
  onSelectStore: (store: StorePublicInfo) => void;
  onLogout: () => void;
}

type DiscoveryMode = 'manual' | 'nearby';

interface StoreSelectorCopy {
  svgPrioritySign: string;
  errLoadStores: string;
  errNoGpsSupport: string;
  errNoNearbyStores: string;
  errNearbyCalc: string;
  errGpsDenied: string;
  errGpsUnavailable: string;
  helloPrefix: string;
  headerLocLabel: string;
  accountProfileAria: string;
  logoutTitle: string;
  searchPlaceholder: string;
  clearSearchAria: string;
  filterBtnAria: string;
  filterLabel: string;
  provinceLabel: string;
  allProvinces: string;
  cityLabel: string;
  cityPlaceholder: string;
  businessCatLabel: string;
  allCategories: string;
  resetFilterBtn: string;
  refreshBtn: string;
  heroTitle: string;
  heroDesc: string;
  priorityLaneTile: string;
  allStoresTile: string;
  runningOrdersTitle: string;
  sectionTitleNearby: string;
  sectionTitleCategory: (cat: string) => string;
  sectionTitleAll: string;
  gpsCoordsPrefix: (lat: string, lng: string) => string;
  nearbySubtitle: string;
  manualSubtitle: (count: number) => string;
  searchingGps: string;
  refreshGps: string;
  viewAllBtn: string;
  findNearbyBtn: string;
  loadingActiveStores: string;
  emptyFilterTitle: string;
  emptyFilterDesc: string;
  showAllStoresBtn: string;
  priorityActiveBadge: string;
  storeStatusOpen: string;
  storeStatusClosed: string;
  dailyStoreFallback: string;
  shopBtn: string;
  seeAllStoresBtn: string;
  searching5Nearest: string;
  enterAndShopBtn: string;
  modalTitle: string;
  modalFreeForever: string;
  modalCloseAria: string;
  modalFullName: string;
  modalPhone: string;
  modalCloseBtn: string;
  modalSignOutBtn: string;
  navAriaLabel: string;
  navHome: string;
  navNearby: string;
  navFilter: string;
  navAccount: string;
}

const STORE_SELECTOR_COPY: Record<AppLanguage, StoreSelectorCopy> = {
  id: {
    svgPrioritySign: 'Jalur Prioritas',
    errLoadStores: 'Gagal memuat daftar toko. Periksa koneksi internet Anda.',
    errNoGpsSupport: 'Browser Anda tidak mendukung fitur GPS. Silakan gunakan pencarian manual atau filter wilayah.',
    errNoNearbyStores: 'Belum ada toko aktif dengan koordinat lokasi terdekat. Silakan pilih dari daftar toko di bawah.',
    errNearbyCalc: 'Gagal menghitung toko terdekat. Silakan coba lagi.',
    errGpsDenied: 'Izin akses lokasi GPS ditolak oleh browser. Aktifkan izin lokasi atau pilih toko secara manual.',
    errGpsUnavailable: 'Lokasi GPS tidak dapat dideteksi saat ini. Coba lagi atau pilih toko secara manual.',
    helloPrefix: 'Halo',
    headerLocLabel: 'Lokasi & Akun:',
    accountProfileAria: 'Profil Akun Konsumen',
    logoutTitle: 'Keluar',
    searchPlaceholder: 'Cari toko, supermarket, atau kebutuhan...',
    clearSearchAria: 'Hapus kata kunci',
    filterBtnAria: 'Filter Wilayah dan Kategori',
    filterLabel: 'Filter',
    provinceLabel: 'Provinsi',
    allProvinces: 'Semua Provinsi',
    cityLabel: 'Kota / Kabupaten',
    cityPlaceholder: 'Ketik nama kota...',
    businessCatLabel: 'Kategori Usaha',
    allCategories: 'Semua Kategori',
    resetFilterBtn: 'Reset Filter',
    refreshBtn: 'Segarkan',
    heroTitle: 'Belanja Tanpa Antre, Duluin Aja!',
    heroDesc: 'Ambil belanjaan di jalur prioritas khusus tanpa antrean kasir.',
    priorityLaneTile: 'Toko Terdekat',
    allStoresTile: 'Semua Toko',
    runningOrdersTitle: 'Pesanan Berjalan',
    sectionTitleNearby: 'Toko Terdekat - Jalur Prioritas',
    sectionTitleCategory: (cat) => `Toko · ${cat}`,
    sectionTitleAll: 'Daftar Toko - Jalur Prioritas',
    gpsCoordsPrefix: (lat, lng) => `Koordinat GPS: ${lat}, ${lng}`,
    nearbySubtitle: 'Toko terdekat di sekitar lokasi GPS Anda',
    manualSubtitle: (count) => `${count} toko siap melayani belanja jalur prioritas`,
    searchingGps: 'Mencari...',
    refreshGps: 'Refresh GPS',
    viewAllBtn: 'Lihat Semua',
    findNearbyBtn: 'Cari Terdekat',
    loadingActiveStores: 'Memuat daftar toko aktif...',
    emptyFilterTitle: 'Belum ada toko yang cocok dengan filter',
    emptyFilterDesc: 'Coba ubah pilihan kategori, provinsi, atau kata kunci pencarian untuk melihat toko lain.',
    showAllStoresBtn: 'Tampilkan Semua Toko',
    priorityActiveBadge: 'Jalur Prioritas Duluin Aktif · Bebas Antre',
    storeStatusOpen: 'Toko Buka',
    storeStatusClosed: 'Toko Tutup',
    dailyStoreFallback: 'Toko Harian',
    shopBtn: 'Belanja',
    seeAllStoresBtn: 'Lihat Semua Toko',
    searching5Nearest: 'Mendeteksi koordinat GPS & mencari toko terdekat di sekitar Anda...',
    enterAndShopBtn: 'Masuk & Belanja',
    modalTitle: 'Akun Konsumen Duluin',
    modalFreeForever: '100% Gratis Selamanya',
    modalCloseAria: 'Tutup profil',
    modalFullName: 'Nama Lengkap',
    modalPhone: 'Nomor HP / WhatsApp',
    modalCloseBtn: 'Tutup',
    modalSignOutBtn: 'Keluar Akun',
    navAriaLabel: 'Navigasi Konsumen',
    navHome: 'Beranda',
    navNearby: 'Terdekat',
    navFilter: 'Filter',
    navAccount: 'Akun',
  },
  en: {
    svgPrioritySign: 'Priority Lane',
    errLoadStores: 'Failed to load store list. Check your internet connection.',
    errNoGpsSupport: 'Your browser does not support GPS. Please use manual search or region filters.',
    errNoNearbyStores: 'No active stores with nearby location coordinates yet. Pick a store below.',
    errNearbyCalc: 'Failed to calculate nearest stores. Please try again.',
    errGpsDenied: 'GPS location access was denied. Enable browser location permission or pick manually.',
    errGpsUnavailable: 'Unable to detect GPS location right now. Try again or pick manually.',
    helloPrefix: 'Hi',
    headerLocLabel: 'Location & Consumer Account:',
    accountProfileAria: 'Consumer Account Profile',
    logoutTitle: 'Sign Out',
    searchPlaceholder: 'Search stores, supermarkets, or daily essentials...',
    clearSearchAria: 'Clear search keyword',
    filterBtnAria: 'Region & Category Filters',
    filterLabel: 'Filter',
    provinceLabel: 'Province / Region',
    allProvinces: 'All Provinces',
    cityLabel: 'City / District',
    cityPlaceholder: 'Type city name...',
    businessCatLabel: 'Store Category',
    allCategories: 'All Categories',
    resetFilterBtn: 'Reset Filters',
    refreshBtn: 'Refresh',
    heroTitle: 'Skip the Line, Shop Duluin!',
    heroDesc: 'Pick up your groceries in the dedicated priority lane with zero cashier wait.',
    priorityLaneTile: 'Priority Lane',
    allStoresTile: 'All Stores',
    runningOrdersTitle: 'Active Orders',
    sectionTitleNearby: 'Nearest Stores - Priority Lane',
    sectionTitleCategory: (cat) => `Stores · ${cat}`,
    sectionTitleAll: 'Store Directory - Priority Lane',
    gpsCoordsPrefix: (lat, lng) => `GPS Coordinates: ${lat}, ${lng}`,
    nearbySubtitle: 'Nearest stores around your GPS location',
    manualSubtitle: (count) => `${count} stores ready for priority lane shopping`,
    searchingGps: 'Locating...',
    refreshGps: 'Refresh GPS',
    viewAllBtn: 'View All',
    findNearbyBtn: 'Find Nearby',
    loadingActiveStores: 'Loading active stores...',
    emptyFilterTitle: 'No stores match your filters',
    emptyFilterDesc: 'Try adjusting the category, province, or search keyword to see more stores.',
    showAllStoresBtn: 'Show All Stores',
    priorityActiveBadge: 'Duluin Priority Lane Active · No Queue',
    storeStatusOpen: 'Store Open',
    storeStatusClosed: 'Store Closed',
    dailyStoreFallback: 'Daily Mart',
    shopBtn: 'Shop',
    seeAllStoresBtn: 'See All Stores',
    searching5Nearest: 'Detecting GPS & finding nearest stores around you...',
    enterAndShopBtn: 'Enter & Shop',
    modalTitle: 'Duluin Consumer Account',
    modalFreeForever: '100% Free Forever',
    modalCloseAria: 'Close profile',
    modalFullName: 'Full Name',
    modalPhone: 'Phone / WhatsApp Number',
    modalCloseBtn: 'Close',
    modalSignOutBtn: 'Sign Out',
    navAriaLabel: 'Consumer Navigation',
    navHome: 'Home',
    navNearby: 'Nearby',
    navFilter: 'Filter',
    navAccount: 'Account',
  },
  de: {
    svgPrioritySign: 'Prioritätsspur',
    errLoadStores: 'Geschäfte konnten nicht geladen werden. Internetverbindung prüfen.',
    errNoGpsSupport: 'Ihr Browser unterstützt kein GPS. Nutzen Sie die manuelle Suche oder Filter.',
    errNoNearbyStores: 'Noch keine aktiven Geschäfte mit Standortkoordinaten in der Nähe gefunden.',
    errNearbyCalc: 'Nächstgelegene Geschäfte konnten nicht berechnet werden. Bitte erneut versuchen.',
    errGpsDenied: 'GPS-Standortzugriff verweigert. Aktivieren Sie die Berechtigung oder wählen Sie manuell.',
    errGpsUnavailable: 'GPS-Standort derzeit nicht ermittelbar. Erneut versuchen oder manuell wählen.',
    helloPrefix: 'Hallo',
    headerLocLabel: 'Standort & Kundenkonto:',
    accountProfileAria: 'Kundenprofil',
    logoutTitle: 'Abmelden',
    searchPlaceholder: 'Geschäfte, Supermärkte oder Waren suchen...',
    clearSearchAria: 'Suchbegriff löschen',
    filterBtnAria: 'Regions- & Kategoriefilter',
    filterLabel: 'Filter',
    provinceLabel: 'Region / Bundesland',
    allProvinces: 'Alle Regionen',
    cityLabel: 'Stadt / Bezirk',
    cityPlaceholder: 'Stadt eingeben...',
    businessCatLabel: 'Geschäftskategorie',
    allCategories: 'Alle Kategorien',
    resetFilterBtn: 'Filter zurücksetzen',
    refreshBtn: 'Aktualisieren',
    heroTitle: 'Ohne Warten einkaufen mit Duluin!',
    heroDesc: 'Holen Sie Ihren Einkauf direkt auf der Prioritätsspur ohne Kassenschlange ab.',
    priorityLaneTile: 'Prioritätsspur',
    allStoresTile: 'Alle Shops',
    runningOrdersTitle: 'Aktive Bestellungen',
    sectionTitleNearby: 'Nächste Geschäfte - Prioritätsspur',
    sectionTitleCategory: (cat) => `Geschäfte · ${cat}`,
    sectionTitleAll: 'Geschäftsverzeichnis - Prioritätsspur',
    gpsCoordsPrefix: (lat, lng) => `GPS-Koordinaten: ${lat}, ${lng}`,
    nearbySubtitle: '5 nächste Geschäfte mit Prioritätsspur',
    manualSubtitle: (count) => `${count} Geschäfte bereit für Prioritätseinkauf`,
    searchingGps: 'Suche...',
    refreshGps: 'GPS aktualisieren',
    viewAllBtn: 'Alle ansehen',
    findNearbyBtn: 'In der Nähe',
    loadingActiveStores: 'Aktive Geschäfte werden geladen...',
    emptyFilterTitle: 'Keine passenden Geschäfte gefunden',
    emptyFilterDesc: 'Passen Sie Kategorie, Region oder Suchbegriff an, um weitere Geschäfte zu sehen.',
    showAllStoresBtn: 'Alle Geschäfte anzeigen',
    priorityActiveBadge: 'Duluin-Prioritätsspur aktiv · Ohne Schlange',
    storeStatusOpen: 'Geschäft Geöffnet',
    storeStatusClosed: 'Geschäft Geschlossen',
    dailyStoreFallback: 'Tagesmarkt',
    shopBtn: 'Einkaufen',
    seeAllStoresBtn: 'Alle Geschäfte ansehen',
    searching5Nearest: 'Suche die 5 nächsten Geschäfte in Ihrer Umgebung...',
    enterAndShopBtn: 'Betreten & Einkaufen',
    modalTitle: 'Duluin Kundenkonto',
    modalFreeForever: 'Dauerhaft 100 % kostenlos',
    modalCloseAria: 'Profil schließen',
    modalFullName: 'Vollständiger Name',
    modalPhone: 'Telefon- / WhatsApp-Nummer',
    modalCloseBtn: 'Schließen',
    modalSignOutBtn: 'Abmelden',
    navAriaLabel: 'Kundennavigation',
    navHome: 'Start',
    navNearby: 'In der Nähe',
    navFilter: 'Filter',
    navAccount: 'Konto',
  },
  vi: {
    svgPrioritySign: 'Làn ưu tiên',
    errLoadStores: 'Không thể tải danh sách cửa hàng. Vui lòng kiểm tra kết nối mạng.',
    errNoGpsSupport: 'Trình duyệt không hỗ trợ GPS. Vui lòng tìm kiếm thủ công hoặc lọc khu vực.',
    errNoNearbyStores: 'Chưa có cửa hàng hoạt động có tọa độ gần bạn. Hãy chọn cửa hàng bên dưới.',
    errNearbyCalc: 'Không thể tính khoảng cách cửa hàng gần nhất. Vui lòng thử lại.',
    errGpsDenied: 'Quyền truy cập GPS bị từ chối. Hãy bật định vị hoặc chọn cửa hàng thủ công.',
    errGpsUnavailable: 'Không thể xác định vị trí GPS lúc này. Hãy thử lại hoặc chọn thủ công.',
    helloPrefix: 'Xin chào',
    headerLocLabel: 'Vị trí & Tài khoản Khách hàng:',
    accountProfileAria: 'Hồ sơ tài khoản khách hàng',
    logoutTitle: 'Đăng xuất',
    searchPlaceholder: 'Tìm cửa hàng, siêu thị hoặc nhu yếu phẩm...',
    clearSearchAria: 'Xóa từ khóa',
    filterBtnAria: 'Bộ lọc khu vực và danh mục',
    filterLabel: 'Bộ lọc',
    provinceLabel: 'Tỉnh / Khu vực',
    allProvinces: 'Tất cả tỉnh thành',
    cityLabel: 'Thành phố / Quận',
    cityPlaceholder: 'Nhập tên thành phố...',
    businessCatLabel: 'Loại hình kinh doanh',
    allCategories: 'Tất cả danh mục',
    resetFilterBtn: 'Đặt lại bộ lọc',
    refreshBtn: 'Làm mới',
    heroTitle: 'Mua sắm không chờ đợi, Duluin ngay!',
    heroDesc: 'Nhận hàng tại làn ưu tiên riêng mà không cần xếp hàng chờ thanh toán.',
    priorityLaneTile: 'Làn Ưu Tiên',
    allStoresTile: 'Tất cả Shop',
    runningOrdersTitle: 'Đơn đang xử lý',
    sectionTitleNearby: 'Cửa hàng gần nhất - Làn Ưu Tiên',
    sectionTitleCategory: (cat) => `Cửa hàng · ${cat}`,
    sectionTitleAll: 'Danh sách Cửa hàng - Làn Ưu Tiên',
    gpsCoordsPrefix: (lat, lng) => `Tọa độ GPS: ${lat}, ${lng}`,
    nearbySubtitle: '5 cửa hàng gần nhất có làn ưu tiên',
    manualSubtitle: (count) => `${count} cửa hàng sẵn sàng phục vụ làn ưu tiên`,
    searchingGps: 'Đang tìm...',
    refreshGps: 'Làm mới GPS',
    viewAllBtn: 'Xem tất cả',
    findNearbyBtn: 'Tìm gần nhất',
    loadingActiveStores: 'Đang tải cửa hàng đang hoạt động...',
    emptyFilterTitle: 'Không có cửa hàng phù hợp với bộ lọc',
    emptyFilterDesc: 'Thử thay đổi danh mục, tỉnh thành hoặc từ khóa để xem cửa hàng khác.',
    showAllStoresBtn: 'Hiển thị tất cả cửa hàng',
    priorityActiveBadge: 'Làn Ưu Tiên Duluin Đang Bật · Không Xếp Hàng',
    storeStatusOpen: 'Cửa hàng đang mở',
    storeStatusClosed: 'Cửa hàng đã đóng',
    dailyStoreFallback: 'Cửa hàng hằng ngày',
    shopBtn: 'Mua sắm',
    seeAllStoresBtn: 'Xem tất cả cửa hàng',
    searching5Nearest: 'Đang tìm 5 cửa hàng gần bạn nhất...',
    enterAndShopBtn: 'Vào & Mua sắm',
    modalTitle: 'Tài khoản Khách hàng Duluin',
    modalFreeForever: 'Miễn phí 100% trọn đời',
    modalCloseAria: 'Đóng hồ sơ',
    modalFullName: 'Họ và tên',
    modalPhone: 'Số điện thoại / WhatsApp',
    modalCloseBtn: 'Đóng',
    modalSignOutBtn: 'Đăng xuất',
    navAriaLabel: 'Điều hướng khách hàng',
    navHome: 'Trang chủ',
    navNearby: 'Gần nhất',
    navFilter: 'Bộ lọc',
    navAccount: 'Tài khoản',
  },
  tl: {
    svgPrioritySign: 'Priority Lane',
    errLoadStores: 'Nabigong i-load ang listahan ng tindahan. Suriin ang iyong internet.',
    errNoGpsSupport: 'Hindi suportado ng browser ang GPS. Gumamit ng manual na paghahanap o filter.',
    errNoNearbyStores: 'Wala pang aktibong tindahan na may malapit na GPS coordinate. Pumili sa ibaba.',
    errNearbyCalc: 'Nabigong kalkulahin ang pinakamalapit na tindahan. Subukan muli.',
    errGpsDenied: 'Tinanggihan ang pahintulot sa GPS. I-on ito sa browser o pumili nang mano-mano.',
    errGpsUnavailable: 'Hindi matukoy ang lokasyon sa GPS ngayon. Subukan muli o pumili nang mano-mano.',
    helloPrefix: 'Kamusta',
    headerLocLabel: 'Lokasyon at Account ng Mamimili:',
    accountProfileAria: 'Profile ng Account',
    logoutTitle: 'Mag-logout',
    searchPlaceholder: 'Maghanap ng tindahan, supermarket, o pang-araw-araw na gamit...',
    clearSearchAria: 'Burahin ang hinahanap',
    filterBtnAria: 'Mga Filter ng Lugar at Kategorya',
    filterLabel: 'I-filter',
    provinceLabel: 'Lalawigan',
    allProvinces: 'Lahat ng Lalawigan',
    cityLabel: 'Lungsod / Bayan',
    cityPlaceholder: 'I-type ang pangalan ng lungsod...',
    businessCatLabel: 'Kategorya ng Negosyo',
    allCategories: 'Lahat ng Kategorya',
    resetFilterBtn: 'I-reset ang Filter',
    refreshBtn: 'I-refresh',
    heroTitle: 'Mamili Nang Walang Pila, Duluin Na!',
    heroDesc: 'Kunin ang iyong pinamili sa espesyal na priority lane nang walang mahabang pila sa cashier.',
    priorityLaneTile: 'Priority Lane',
    allStoresTile: 'Lahat ng Shop',
    runningOrdersTitle: 'Mga Aktibong Order',
    sectionTitleNearby: 'Pinakamalapit na Tindahan - Priority Lane',
    sectionTitleCategory: (cat) => `Tindahan · ${cat}`,
    sectionTitleAll: 'Listahan ng Tindahan - Priority Lane',
    gpsCoordsPrefix: (lat, lng) => `Mga Coordinate ng GPS: ${lat}, ${lng}`,
    nearbySubtitle: '5 pinakamalapit na tindahan na may priority lane',
    manualSubtitle: (count) => `${count} tindahan ang handang maglingkod sa priority lane`,
    searchingGps: 'Naghahanap...',
    refreshGps: 'I-refresh ang GPS',
    viewAllBtn: 'Tingnan Lahat',
    findNearbyBtn: 'Hanapin Malapit',
    loadingActiveStores: 'Nilo-load ang mga aktibong tindahan...',
    emptyFilterTitle: 'Walang tindahang tumutugma sa filter',
    emptyFilterDesc: 'Subukang baguhin ang kategorya, lalawigan, o keyword upang makakita ng iba pa.',
    showAllStoresBtn: 'Ipakita Lahat ng Tindahan',
    priorityActiveBadge: 'Aktibo ang Duluin Priority Lane · Walang Pila',
    storeStatusOpen: 'Bukas ang Tindahan',
    storeStatusClosed: 'Sarado ang Tindahan',
    dailyStoreFallback: 'Pang-araw-araw na Tindahan',
    shopBtn: 'Mamili',
    seeAllStoresBtn: 'Tingnan Lahat ng Tindahan',
    searching5Nearest: 'Hinahanap ang 5 pinakamalapit na tindahan sa paligid mo...',
    enterAndShopBtn: 'Pumasok & Mamili',
    modalTitle: 'Duluin Consumer Account',
    modalFreeForever: '100% Libre Magpakailanman',
    modalCloseAria: 'Isara ang profile',
    modalFullName: 'Buong Pangalan',
    modalPhone: 'Numero ng Telepono / WhatsApp',
    modalCloseBtn: 'Isara',
    modalSignOutBtn: 'Mag-logout',
    navAriaLabel: 'Nabigasyon ng Mamimili',
    navHome: 'Home',
    navNearby: 'Malapit',
    navFilter: 'I-filter',
    navAccount: 'Account',
  },
  ko: {
    svgPrioritySign: '우선 패스트트랙',
    errLoadStores: '매장 목록을 불러오지 못했습니다. 인터넷 연결을 확인하세요.',
    errNoGpsSupport: '브라우저가 GPS를 지원하지 않습니다. 직접 검색하거나 지역 필터를 사용해 주세요.',
    errNoNearbyStores: '위치 좌표가 등록된 가까운 활성 매장이 아직 없습니다. 아래에서 선택해 주세요.',
    errNearbyCalc: '가까운 매장을 계산하지 못했습니다. 다시 시도해 주세요.',
    errGpsDenied: 'GPS 위치 권한이 거부되었습니다. 위치 권한을 켜거나 직접 선택해 주세요.',
    errGpsUnavailable: '현재 GPS 위치를 감지할 수 없습니다. 다시 시도하거나 직접 선택해 주세요.',
    helloPrefix: '안녕하세요',
    headerLocLabel: '위치 및 소비자 계정:',
    accountProfileAria: '소비자 계정 프로필',
    logoutTitle: '로그아웃',
    searchPlaceholder: '매장, 슈퍼마켓 또는 생필품 검색...',
    clearSearchAria: '검색어 지우기',
    filterBtnAria: '지역 및 업종 필터',
    filterLabel: '필터',
    provinceLabel: '시 / 도',
    allProvinces: '전체 지역',
    cityLabel: '시 / 군 / 구',
    cityPlaceholder: '도시 이름을 입력하세요...',
    businessCatLabel: '업종 카테고리',
    allCategories: '전체 카테고리',
    resetFilterBtn: '필터 초기화',
    refreshBtn: '새로고침',
    heroTitle: '줄 서지 않는 쇼핑, 지금 바로 Duluin!',
    heroDesc: '계산대 대기 없이 전용 우선 패스트트랙에서 상품을 바로 수령하세요.',
    priorityLaneTile: '우선 패스트트랙',
    allStoresTile: '전체 매장',
    runningOrdersTitle: '진행 중인 주문',
    sectionTitleNearby: '가까운 매장 - 우선 패스트트랙',
    sectionTitleCategory: (cat) => `매장 · ${cat}`,
    sectionTitleAll: '매장 목록 - 우선 패스트트랙',
    gpsCoordsPrefix: (lat, lng) => `GPS 좌표: ${lat}, ${lng}`,
    nearbySubtitle: '우선 패스트트랙 지원 가까운 매장 TOP 5',
    manualSubtitle: (count) => `우선 패스트트랙 이용 가능 매장 ${count}곳`,
    searchingGps: '탐색 중...',
    refreshGps: 'GPS 새로고침',
    viewAllBtn: '전체 보기',
    findNearbyBtn: '내 주변 찾기',
    loadingActiveStores: '운영 중인 매장을 불러오는 중...',
    emptyFilterTitle: '필터 조건에 맞는 매장이 없습니다',
    emptyFilterDesc: '카테고리, 지역 또는 검색어를 변경해 다른 매장을 찾아보세요.',
    showAllStoresBtn: '모든 매장 보기',
    priorityActiveBadge: 'Duluin 우선 패스트트랙 운영 중 · 대기 없음',
    storeStatusOpen: '매장 영업 중',
    storeStatusClosed: '매장 영업 종료',
    dailyStoreFallback: '생활용품 매장',
    shopBtn: '쇼핑하기',
    seeAllStoresBtn: '모든 매장 보기',
    searching5Nearest: '주변에서 가장 가까운 매장 5곳을 찾는 중...',
    enterAndShopBtn: '입장 & 쇼핑하기',
    modalTitle: 'Duluin 소비자 계정',
    modalFreeForever: '평생 100% 무료',
    modalCloseAria: '프로필 닫기',
    modalFullName: '이름',
    modalPhone: '휴대폰 / WhatsApp 번호',
    modalCloseBtn: '닫기',
    modalSignOutBtn: '로그아웃',
    navAriaLabel: '소비자 탐색',
    navHome: '홈',
    navNearby: '주변',
    navFilter: '필터',
    navAccount: '계정',
  },
  ja: {
    svgPrioritySign: '優先レーン',
    errLoadStores: '店舗リストを読み込めませんでした。通信状況をご確認ください。',
    errNoGpsSupport: 'お使いのブラウザはGPSに対応していません。手動検索や地域フィルターをご利用ください。',
    errNoNearbyStores: '位置座標が登録された近くの営業中店舗がまだありません。下から選択してください。',
    errNearbyCalc: '最寄り店舗の計算に失敗しました。もう一度お試しください。',
    errGpsDenied: 'GPS位置情報の権限が拒否されました。設定を有効にするか手動でお選びください。',
    errGpsUnavailable: '現在GPS位置を検出できません。再試行するか手動でお選びください。',
    helloPrefix: 'こんにちは',
    headerLocLabel: '現在地＆お客様アカウント：',
    accountProfileAria: 'お客様アカウント情報',
    logoutTitle: 'ログアウト',
    searchPlaceholder: '店舗・スーパー・日用品を検索...',
    clearSearchAria: '検索ワードを消去',
    filterBtnAria: '地域・カテゴリーフィルター',
    filterLabel: '絞り込み',
    provinceLabel: '都道府県・地域',
    allProvinces: 'すべての地域',
    cityLabel: '市区町村',
    cityPlaceholder: '市区町村を入力...',
    businessCatLabel: '業種カテゴリー',
    allCategories: 'すべてのカテゴリー',
    resetFilterBtn: 'リセット',
    refreshBtn: '更新',
    heroTitle: '並ばずお買い物、Duluinにおまかせ！',
    heroDesc: 'レジの行列に並ばず、専用の優先レーンでスマートに商品を受け取れます。',
    priorityLaneTile: '優先レーン',
    allStoresTile: 'すべての店舗',
    runningOrdersTitle: '進行中のご注文',
    sectionTitleNearby: '近くの店舗 - 優先レーン',
    sectionTitleCategory: (cat) => `店舗 · ${cat}`,
    sectionTitleAll: '店舗一覧 - 優先レーン',
    gpsCoordsPrefix: (lat, lng) => `GPS座標: ${lat}, ${lng}`,
    nearbySubtitle: '優先レーン対応の最寄り5店舗',
    manualSubtitle: (count) => `優先レーン対応中の店舗：${count}件`,
    searchingGps: '検索中...',
    refreshGps: 'GPSを更新',
    viewAllBtn: 'すべて見る',
    findNearbyBtn: '近くを探す',
    loadingActiveStores: '営業中の店舗を読み込んでいます...',
    emptyFilterTitle: '条件に一致する店舗がありません',
    emptyFilterDesc: 'カテゴリー、地域、または検索キーワードを変更してお試しください。',
    showAllStoresBtn: 'すべての店舗を表示',
    priorityActiveBadge: 'Duluin 優先レーン稼働中 · 行列なし',
    storeStatusOpen: '営業中',
    storeStatusClosed: '閉店中',
    dailyStoreFallback: '日用品ストア',
    shopBtn: '買い物する',
    seeAllStoresBtn: 'すべての店舗を見る',
    searching5Nearest: '周辺の最寄り店舗5件を検索しています...',
    enterAndShopBtn: '入店してお買い物',
    modalTitle: 'Duluin お客様アカウント',
    modalFreeForever: 'ずっと完全無料',
    modalCloseAria: 'プロフィールを閉じる',
    modalFullName: 'お名前',
    modalPhone: '携帯番号 / WhatsApp',
    modalCloseBtn: '閉じる',
    modalSignOutBtn: 'ログアウト',
    navAriaLabel: 'お客様ナビゲーション',
    navHome: 'ホーム',
    navNearby: '近く',
    navFilter: '絞り込み',
    navAccount: 'アカウント',
  },
  ar: {
    svgPrioritySign: 'مسار الأولوية',
    errLoadStores: 'فشل تحميل قائمة المتاجر. تحقق من اتصالك بالإنترنت.',
    errNoGpsSupport: 'متصفحك لا يدعم GPS. يرجى استخدام البحث اليدوي أو تصفية المناطق.',
    errNoNearbyStores: 'لا توجد متاجر نشطة بإحداثيات قريبة حاليًا. اختر متجرًا من القائمة أدناه.',
    errNearbyCalc: 'تعذر حساب أقرب المتاجر. يرجى المحاولة مرة أخرى.',
    errGpsDenied: 'تم رفض إذن موقع GPS. فعّل إذن الموقع في المتصفح أو اختر يدويًا.',
    errGpsUnavailable: 'تعذر تحديد موقع GPS حاليًا. حاول مجددًا أو اختر متجرًا يدويًا.',
    helloPrefix: 'مرحبًا',
    headerLocLabel: 'الموقع وحساب المستهلك:',
    accountProfileAria: 'ملف حساب المستهلك',
    logoutTitle: 'تسجيل الخروج',
    searchPlaceholder: 'ابحث عن متجر أو سوبر ماركت أو مستلزمات يومية...',
    clearSearchAria: 'مسح كلمة البحث',
    filterBtnAria: 'تصفية المنطقة والفئة',
    filterLabel: 'تصفية',
    provinceLabel: 'المنطقة / المحافظة',
    allProvinces: 'كل المناطق',
    cityLabel: 'المدينة / الحي',
    cityPlaceholder: 'اكتب اسم المدينة...',
    businessCatLabel: 'فئة النشاط',
    allCategories: 'كل الفئات',
    resetFilterBtn: 'إعادة ضبط الفلتر',
    refreshBtn: 'تحديث',
    heroTitle: 'تسوّق بلا طابور، مع Duluin!',
    heroDesc: 'استلم مشترياتك من مسار الأولوية المخصص دون انتظار طوابير الكاشير.',
    priorityLaneTile: 'مسار الأولوية',
    allStoresTile: 'كل المتاجر',
    runningOrdersTitle: 'الطلبات الجارية',
    sectionTitleNearby: 'أقرب المتاجر - مسار الأولوية',
    sectionTitleCategory: (cat) => `متاجر · ${cat}`,
    sectionTitleAll: 'قائمة المتاجر - مسار الأولوية',
    gpsCoordsPrefix: (lat, lng) => `إحداثيات GPS: ${lat}، ${lng}`,
    nearbySubtitle: 'أقرب 5 متاجر توفر مسار الأولوية',
    manualSubtitle: (count) => `${count} متجرًا جاهزًا لخدمة التسوق عبر مسار الأولوية`,
    searchingGps: 'جارٍ البحث...',
    refreshGps: 'تحديث GPS',
    viewAllBtn: 'عرض الكل',
    findNearbyBtn: 'ابحث عن الأقرب',
    loadingActiveStores: 'جارٍ تحميل قائمة المتاجر النشطة...',
    emptyFilterTitle: 'لا توجد متاجر مطابقة للبحث',
    emptyFilterDesc: 'جرّب تغيير الفئة أو المنطقة أو كلمة البحث لرؤية متاجر أخرى.',
    showAllStoresBtn: 'عرض كل المتاجر',
    priorityActiveBadge: 'مسار أولوية Duluin مفعّل · بلا انتظار',
    storeStatusOpen: 'المتجر مفتوح',
    storeStatusClosed: 'المتجر مغلق',
    dailyStoreFallback: 'متجر يومي',
    shopBtn: 'تسوق',
    seeAllStoresBtn: 'عرض جميع المتاجر',
    searching5Nearest: 'جارٍ البحث عن أقرب 5 متاجر حولك...',
    enterAndShopBtn: 'ادخل وتسوّق',
    modalTitle: 'حساب مستهلك Duluin',
    modalFreeForever: 'مجاني 100% للأبد',
    modalCloseAria: 'إغلاق الملف',
    modalFullName: 'الاسم الكامل',
    modalPhone: 'رقم الهاتف / واتساب',
    modalCloseBtn: 'إغلاق',
    modalSignOutBtn: 'تسجيل الخروج',
    navAriaLabel: 'تنقل المستهلك',
    navHome: 'الرئيسية',
    navNearby: 'الأقرب',
    navFilter: 'تصفية',
    navAccount: 'الحساب',
  },
  zh: {
    svgPrioritySign: '优先通道',
    errLoadStores: '无法加载门店列表，请检查您的网络连接。',
    errNoGpsSupport: '您的浏览器不支持 GPS 定位，请使用手动搜索或地区筛选。',
    errNoNearbyStores: '附近暂无已登记坐标的营业门店，请从下方门店列表选择。',
    errNearbyCalc: '计算附近门店失败，请重试。',
    errGpsDenied: 'GPS 定位权限已被拒绝，请在浏览器中开启权限或手动挑选门店。',
    errGpsUnavailable: '暂时无法获取当前 GPS 位置，请重试或手动挑选门店。',
    helloPrefix: '您好',
    headerLocLabel: '位置与顾客账号：',
    accountProfileAria: '顾客账号资料',
    logoutTitle: '退出登录',
    searchPlaceholder: '搜索门店、大型超市或日常用品...',
    clearSearchAria: '清空搜索词',
    filterBtnAria: '地区与类别筛选',
    filterLabel: '筛选',
    provinceLabel: '省份 / 地区',
    allProvinces: '全部地区',
    cityLabel: '城市 / 区县',
    cityPlaceholder: '输入城市名称...',
    businessCatLabel: '门店类型',
    allCategories: '全部类别',
    resetFilterBtn: '重置筛选',
    refreshBtn: '刷新',
    heroTitle: '免排队购物，选 Duluin 就对了！',
    heroDesc: '在专属优先通道直接取货，无需在收银台前漫长排队。',
    priorityLaneTile: '优先通道',
    allStoresTile: '全部门店',
    runningOrdersTitle: '进行中的订单',
    sectionTitleNearby: '附近门店 - 优先通道',
    sectionTitleCategory: (cat) => `门店 · ${cat}`,
    sectionTitleAll: '门店列表 - 优先通道',
    gpsCoordsPrefix: (lat, lng) => `GPS 坐标：${lat}, ${lng}`,
    nearbySubtitle: '支持优先通道的最近 5 家门店',
    manualSubtitle: (count) => `共 ${count} 家门店可提供优先通道快速购物`,
    searchingGps: '定位中...',
    refreshGps: '刷新定位',
    viewAllBtn: '查看全部',
    findNearbyBtn: '查找附近',
    loadingActiveStores: '正在加载营业中的门店...',
    emptyFilterTitle: '暂无符合筛选条件的门店',
    emptyFilterDesc: '尝试调整类别、地区或搜索关键词，查看更多门店。',
    showAllStoresBtn: '显示全部门店',
    priorityActiveBadge: 'Duluin 优先通道已启用 · 免排队',
    storeStatusOpen: '门店营业中',
    storeStatusClosed: '门店已打烊',
    dailyStoreFallback: '日常便利店',
    shopBtn: '去购物',
    seeAllStoresBtn: '查看全部门店',
    searching5Nearest: '正在查找您附近的 5 家最近门店...',
    enterAndShopBtn: '进入逛逛',
    modalTitle: 'Duluin 顾客账号',
    modalFreeForever: '永久 100% 免费',
    modalCloseAria: '关闭资料',
    modalFullName: '姓名',
    modalPhone: '手机号 / WhatsApp',
    modalCloseBtn: '关闭',
    modalSignOutBtn: '退出账号',
    navAriaLabel: '顾客导航',
    navHome: '首页',
    navNearby: '附近',
    navFilter: '筛选',
    navAccount: '我的',
  },
  pt: {
    svgPrioritySign: 'Via Prioritária',
    errLoadStores: 'Falha ao carregar lista de lojas. Verifique a ligação à internet.',
    errNoGpsSupport: 'O navegador não suporta GPS. Utilize a pesquisa manual ou os filtros.',
    errNoNearbyStores: 'Ainda não há lojas ativas com coordenadas próximas. Escolha uma loja abaixo.',
    errNearbyCalc: 'Falha ao calcular as lojas mais próximas. Tente novamente.',
    errGpsDenied: 'Permissão de localização GPS recusada. Ative no navegador ou escolha manualmente.',
    errGpsUnavailable: 'Não foi possível detetar o GPS agora. Tente novamente ou escolha manualmente.',
    helloPrefix: 'Olá',
    headerLocLabel: 'Localização e Conta do Consumidor:',
    accountProfileAria: 'Perfil da Conta',
    logoutTitle: 'Sair',
    searchPlaceholder: 'Pesquisar lojas, supermercados ou essenciais...',
    clearSearchAria: 'Limpar pesquisa',
    filterBtnAria: 'Filtros de Região e Categoria',
    filterLabel: 'Filtrar',
    provinceLabel: 'Província / Distrito',
    allProvinces: 'Todas as Províncias',
    cityLabel: 'Cidade / Concelho',
    cityPlaceholder: 'Escreva o nome da cidade...',
    businessCatLabel: 'Categoria da Loja',
    allCategories: 'Todas as Categorias',
    resetFilterBtn: 'Limpar Filtros',
    refreshBtn: 'Atualizar',
    heroTitle: 'Compras Sem Filas, Use o Duluin!',
    heroDesc: 'Levante as suas compras na via prioritária dedicada sem esperar na caixa.',
    priorityLaneTile: 'Via Prioritária',
    allStoresTile: 'Todas as Lojas',
    runningOrdersTitle: 'Pedidos em Curso',
    sectionTitleNearby: 'Lojas Mais Próximas - Via Prioritária',
    sectionTitleCategory: (cat) => `Lojas · ${cat}`,
    sectionTitleAll: 'Lista de Lojas - Via Prioritária',
    gpsCoordsPrefix: (lat, lng) => `Coordenadas GPS: ${lat}, ${lng}`,
    nearbySubtitle: '5 lojas mais próximas com via prioritária',
    manualSubtitle: (count) => `${count} lojas prontas para compras na via prioritária`,
    searchingGps: 'A procurar...',
    refreshGps: 'Atualizar GPS',
    viewAllBtn: 'Ver Todas',
    findNearbyBtn: 'Procurar Perto',
    loadingActiveStores: 'A carregar lojas ativas...',
    emptyFilterTitle: 'Nenhuma loja corresponde aos filtros',
    emptyFilterDesc: 'Tente alterar a categoria, província ou palavra-chave para ver outras lojas.',
    showAllStoresBtn: 'Mostrar Todas as Lojas',
    priorityActiveBadge: 'Via Prioritária Duluin Ativa · Sem Filas',
    storeStatusOpen: 'Loja Aberta',
    storeStatusClosed: 'Loja Fechada',
    dailyStoreFallback: 'Loja Diária',
    shopBtn: 'Comprar',
    seeAllStoresBtn: 'Ver Todas as Lojas',
    searching5Nearest: 'A procurar as 5 lojas mais próximas de si...',
    enterAndShopBtn: 'Entrar e Comprar',
    modalTitle: 'Conta Consumidor Duluin',
    modalFreeForever: '100% Grátis Para Sempre',
    modalCloseAria: 'Fechar perfil',
    modalFullName: 'Nome Completo',
    modalPhone: 'Telemóvel / WhatsApp',
    modalCloseBtn: 'Fechar',
    modalSignOutBtn: 'Terminar Sessão',
    navAriaLabel: 'Navegação do Consumidor',
    navHome: 'Início',
    navNearby: 'Perto',
    navFilter: 'Filtrar',
    navAccount: 'Conta',
  },
  ms: {
    svgPrioritySign: 'Laluan Keutamaan',
    errLoadStores: 'Gagal memuatkan senarai kedai. Sila semak sambungan internet anda.',
    errNoGpsSupport: 'Pelayar anda tidak menyokong ciri GPS. Sila guna carian manual atau penapis wilayah.',
    errNoNearbyStores: 'Belum ada kedai aktif dengan koordinat lokasi terdekat. Sila pilih daripada senarai di bawah.',
    errNearbyCalc: 'Gagal mengira kedai terdekat. Sila cuba lagi.',
    errGpsDenied: 'Kebenaran akses lokasi GPS ditolak. Aktifkan kebenaran lokasi atau pilih kedai secara manual.',
    errGpsUnavailable: 'Lokasi GPS tidak dapat dikesan buat masa ini. Cuba lagi atau pilih kedai secara manual.',
    helloPrefix: 'Hai',
    headerLocLabel: 'Lokasi & Akaun Pelanggan:',
    accountProfileAria: 'Profil Akaun Pelanggan',
    logoutTitle: 'Log Keluar',
    searchPlaceholder: 'Cari kedai, pasar raya, atau keperluan harian...',
    clearSearchAria: 'Padam kata kunci',
    filterBtnAria: 'Penapis Wilayah dan Kategori',
    filterLabel: 'Tapis',
    provinceLabel: 'Wilayah / Negeri',
    allProvinces: 'Semua Wilayah',
    cityLabel: 'Bandar / Daerah',
    cityPlaceholder: 'Taip nama bandar...',
    businessCatLabel: 'Kategori Perniagaan',
    allCategories: 'Semua Kategori',
    resetFilterBtn: 'Tetapkan Semula',
    refreshBtn: 'Muat Semula',
    heroTitle: 'Belanja Tanpa Beratur, Duluin Aja!',
    heroDesc: 'Ambil barang belanja di laluan keutamaan khas tanpa beratur di kaunter juruwang.',
    priorityLaneTile: 'Laluan Keutamaan',
    allStoresTile: 'Semua Kedai',
    runningOrdersTitle: 'Pesanan Sedang Berjalan',
    sectionTitleNearby: 'Kedai Terdekat - Laluan Keutamaan',
    sectionTitleCategory: (cat) => `Kedai · ${cat}`,
    sectionTitleAll: 'Senarai Kedai - Laluan Keutamaan',
    gpsCoordsPrefix: (lat, lng) => `Koordinat GPS: ${lat}, ${lng}`,
    nearbySubtitle: '5 kedai terdekat dengan laluan keutamaan',
    manualSubtitle: (count) => `${count} kedai bersedia melayani belanja laluan keutamaan`,
    searchingGps: 'Mencari...',
    refreshGps: 'Muat Semula GPS',
    viewAllBtn: 'Lihat Semua',
    findNearbyBtn: 'Cari Terdekat',
    loadingActiveStores: 'Memuatkan senarai kedai aktif...',
    emptyFilterTitle: 'Tiada kedai yang sepadan dengan penapis',
    emptyFilterDesc: 'Cuba ubah pilihan kategori, wilayah, atau kata kunci carian untuk melihat kedai lain.',
    showAllStoresBtn: 'Papar Semua Kedai',
    priorityActiveBadge: 'Laluan Keutamaan Duluin Aktif · Tanpa Beratur',
    storeStatusOpen: 'Kedai Buka',
    storeStatusClosed: 'Kedai Tutup',
    dailyStoreFallback: 'Kedai Harian',
    shopBtn: 'Belanja',
    seeAllStoresBtn: 'Lihat Semua Kedai',
    searching5Nearest: 'Mencari 5 kedai terdekat di sekitar anda...',
    enterAndShopBtn: 'Masuk & Belanja',
    modalTitle: 'Akaun Pelanggan Duluin',
    modalFreeForever: '100% Percuma Selamanya',
    modalCloseAria: 'Tutup profil',
    modalFullName: 'Nama Penuh',
    modalPhone: 'Nombor Telefon / WhatsApp',
    modalCloseBtn: 'Tutup',
    modalSignOutBtn: 'Log Keluar Akaun',
    navAriaLabel: 'Navigasi Pelanggan',
    navHome: 'Utama',
    navNearby: 'Terdekat',
    navFilter: 'Tapis',
    navAccount: 'Akaun',
  },
};

function getCategoryTileVisual(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('supermarket')) {
    return {
      bg: 'bg-[#E9F8EF] border-[#D0F0DC]',
      icon: (
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M5 9h4l2.8 13.5a2 2 0 0 0 2 1.6h11.8a2 2 0 0 0 1.9-1.5L30 13H10.5"
            stroke="#15803D"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="13" y="14.5" width="4.5" height="5" rx="1.2" fill="#F59E0B" />
          <rect x="18.8" y="13.5" width="5" height="6" rx="1.2" fill="#22C55E" />
          <circle cx="14.5" cy="28" r="2" fill="#15803D" />
          <circle cx="24.5" cy="28" r="2" fill="#15803D" />
        </svg>
      ),
    };
  }
  if (lower.includes('minimarket') || lower.includes('swalayan')) {
    return {
      bg: 'bg-[#FDEEEF] border-[#F7D7DA]',
      icon: (
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M7 15.5V27a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V15.5"
            stroke="#9E1B24"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 14.5 8 8.5h20l2.5 6a3 3 0 0 1-5.4 1.6 3 3 0 0 1-4.8 0 3 3 0 0 1-4.8 0 3 3 0 0 1-4.8 0 3 3 0 0 1-5.2-1.6Z"
            fill="#F9D2D5"
            stroke="#9E1B24"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <rect x="14.5" y="21" width="7" height="8" rx="1.2" fill="#FFFFFF" stroke="#9E1B24" strokeWidth="1.8" />
        </svg>
      ),
    };
  }
  if (lower.includes('apotek') || lower.includes('obat') || lower.includes('kesehatan')) {
    return {
      bg: 'bg-[#EAF4FF] border-[#D0E6FF]',
      icon: (
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M18 29s-10-6.2-10-13.5A6 6 0 0 1 18 11a6 6 0 0 1 10 4.5C28 22.8 18 29 18 29Z"
            fill="#DBEAFE"
            stroke="#0369A1"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 14.5v7M14.5 18h7" stroke="#0369A1" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  if (lower.includes('makan') || lower.includes('kuliner') || lower.includes('sayur') || lower.includes('buah')) {
    return {
      bg: 'bg-[#FFF8E6] border-[#FDE8B4]',
      icon: (
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M11 8v8a3 3 0 0 0 3 3v9M14 8v6M17 8v8a3 3 0 0 1-3 3"
            stroke="#B45309"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24 8v20M24 8c2.8 0 4 2.8 4 6.5 0 2.5-1.4 4.5-4 4.5"
            stroke="#B45309"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    };
  }
  if (lower.includes('kosmetik') || lower.includes('kecantikan')) {
    return {
      bg: 'bg-[#F5EEFF] border-[#E7D5FE]',
      icon: (
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M18 7l2 6.2L26.2 15 20 17.2 18 23.5l-2-6.3L9.8 15l6.2-1.8L18 7Z"
            fill="#EDE9FE"
            stroke="#7E22CE"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M26 22l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4Z" fill="#A855F7" />
        </svg>
      ),
    };
  }
  return {
    bg: 'bg-[#FFF2E6] border-[#FDE0C7]',
    icon: (
      <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
        <path
          d="M8 12h3.5l2.2 9.5a2 2 0 0 0 2 1.5h9.5a2 2 0 0 0 1.9-1.4L29 15H17.5"
          stroke="#C2410C"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 15v-5.5a6.5 6.5 0 0 1 9 5.5"
          fill="#FED7AA"
          stroke="#C2410C"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15.5" cy="27.5" r="2.1" fill="#C2410C" />
        <circle cx="24.5" cy="27.5" r="2.1" fill="#C2410C" />
      </svg>
    ),
  };
}

const StoreAisleThumbnail: React.FC<{ accent?: 'sky' | 'emerald'; isClosed?: boolean }> = ({
  accent = 'sky',
  isClosed = false,
}) => (
  <div
    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border shrink-0 flex items-center justify-center relative transition-all ${
      isClosed
        ? 'grayscale opacity-80 bg-stone-100 border-stone-300'
        : accent === 'emerald'
          ? 'bg-gradient-to-br from-[#F9ECEC] via-[#F6F3EE] to-[#EFECE6] border-[#E5DFD6]'
          : 'bg-gradient-to-br from-[#F6F3EE] via-[#EFECE6] to-[#F9ECEC] border-[#E5DFD6]'
    }`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
      <rect x="8" y="18" width="18" height="44" rx="3" fill="#CBD5E1" fillOpacity="0.65" />
      <rect x="11" y="23" width="12" height="5" rx="1.5" fill="#C94B53" fillOpacity="0.85" />
      <rect x="11" y="33" width="12" height="5" rx="1.5" fill="#38BDF8" fillOpacity="0.85" />
      <rect x="11" y="43" width="12" height="5" rx="1.5" fill="#34D399" fillOpacity="0.85" />

      <rect x="54" y="18" width="18" height="44" rx="3" fill="#CBD5E1" fillOpacity="0.65" />
      <rect x="57" y="23" width="12" height="5" rx="1.5" fill="#FBBF24" fillOpacity="0.9" />
      <rect x="57" y="33" width="12" height="5" rx="1.5" fill="#60A5FA" fillOpacity="0.85" />
      <rect x="57" y="43" width="12" height="5" rx="1.5" fill="#A78BFA" fillOpacity="0.8" />

      <path d="M26 62L33 34H47L54 62H26Z" fill="#FFFFFF" fillOpacity="0.88" />
      <path d="M35 62L38 40H42L45 62H35Z" fill="#9E1B24" fillOpacity="0.22" />
      <rect x="31" y="12" width="18" height="14" rx="4" fill="#9E1B24" />
      <path
        d="M36 22c3.5 1 6.5-.8 8-3.8l1.2.6.3-3-3 1 1 .6c-1.3 2.5-4 4-7.5 4.6Z"
        fill="#FACC15"
      />
    </svg>
  </div>
);

export const ConsumerStoreSelectorView: React.FC<ConsumerStoreSelectorViewProps> = ({
  consumer,
  isOnline,
  selectedStore = null,
  focusReceiptNumber,
  onSelectStore,
  onLogout,
}) => {
  const { language } = useI18n();
  const copy = STORE_SELECTOR_COPY[language] || STORE_SELECTOR_COPY.en;

  const [mode, setMode] = useState<DiscoveryMode>('manual');
  const [activeSection, setActiveSection] = useState<'home' | 'stores' | 'orders'>(() =>
    focusReceiptNumber ? 'orders' : 'home'
  );
  const [storePage, setStorePage] = useState(1);
  const STORES_PER_PAGE = 3;
  const [categories, setCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );

  const [provinceFilter, setProvinceFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [previewBannerIdx, setPreviewBannerIdx] = useState<number | null>(null);
  const [rawDeveloperBanners, setRawDeveloperBanners] = useState<AdBannerRecord[]>([]);
  const [heroBannerIdx, setHeroBannerIdx] = useState(0);
  const [failedBannerKeys, setFailedBannerKeys] = useState<Record<string, boolean>>({});
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const [trackedOrdersCount, setTrackedOrdersCount] = useState<number>(() =>
    getTrackedConsumerReceipts().length
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    const refreshTracked = () => {
      setTrackedOrdersCount(getTrackedConsumerReceipts().length);
    };
    refreshTracked();
    window.addEventListener('storage', refreshTracked);
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, refreshTracked);
    return () => {
      window.removeEventListener('storage', refreshTracked);
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, refreshTracked);
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // Ignore stop errors
        }
      }
    };
  }, []);

  const handleToggleVoiceSearch = useCallback(() => {
    setVoiceFeedback('');
    if (isVoiceListening && speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsVoiceListening(false);
      return;
    }

    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      searchInputRef.current?.focus();
      setVoiceFeedback('Pencarian suara belum didukung di browser ini. Ketik langsung di kolom cari.');
      window.setTimeout(() => setVoiceFeedback(''), 3200);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === 'id' ? 'id-ID' : language === 'ms' ? 'ms-MY' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (spoken) {
          setSearchFilter(spoken);
          if (mode !== 'manual') setMode('manual');
          setActiveSection('stores');
        }
      };
      rec.onerror = () => {
        setIsVoiceListening(false);
      };
      rec.onend = () => {
        setIsVoiceListening(false);
        speechRecRef.current = null;
      };
      speechRecRef.current = rec;
      setIsVoiceListening(true);
      rec.start();
    } catch {
      setIsVoiceListening(false);
      searchInputRef.current?.focus();
    }
  }, [isVoiceListening, language, mode]);

  useEffect(() => {
    if (focusReceiptNumber) {
      setActiveSection('orders');
    }
  }, [focusReceiptNumber]);

  useEffect(() => {
    setStorePage(1);
  }, [mode, provinceFilter, cityFilter, categoryFilter, searchFilter]);

  const [allStores, setAllStores] = useState<StorePublicInfo[]>([]);
  const [loadingManual, setLoadingManual] = useState(true);
  const [manualError, setManualError] = useState('');

  const [locatingNearby, setLocatingNearby] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyResults, setNearbyResults] = useState<
    Array<{ store: StorePublicInfo; distanceKm: number }>
  >([]);

  const nearbyCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    nearbyCoordsRef.current = nearbyCoords;
  }, [nearbyCoords]);

  const applyLiveStoreList = useCallback((rawStores: StorePublicInfo[]) => {
    const normalized = rawStores
      .filter((s) => s && s.isActive && s.isRegistered !== false)
      .map((s) => ({ ...s, isOpen: s.isOpen !== false }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
    setAllStores(normalized);

    const coords = nearbyCoordsRef.current;
    if (coords) {
      const nextNearest = normalized
        .filter(
          (s) =>
            typeof s.latitude === 'number' &&
            Number.isFinite(s.latitude) &&
            typeof s.longitude === 'number' &&
            Number.isFinite(s.longitude) &&
            !(s.latitude === 0 && s.longitude === 0)
        )
        .map((store) => ({
          store,
          distanceKm: haversineDistanceKm(
            coords.lat,
            coords.lng,
            store.latitude as number,
            store.longitude as number
          ),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 20);
      setNearbyResults(nextNearest);
    }
  }, []);

  const silentRefreshStores = useCallback(async () => {
    try {
      const storesList = await dataRepository.discoverStores();
      applyLiveStoreList(storesList);
    } catch {
      // Preserve currently rendered stores cleanly
    }
  }, [applyLiveStoreList]);

  const loadStoresAndCategories = useCallback(async () => {
    setLoadingManual(true);
    setManualError('');
    try {
      const [storesList, catsList] = await Promise.all([
        dataRepository.discoverStores(),
        dataRepository.listBusinessCategories(),
      ]);
      applyLiveStoreList(storesList);
      if (catsList.length > 0) {
        setCategories(catsList);
      }
    } catch {
      setManualError('errLoadStores');
    } finally {
      setLoadingManual(false);
    }
  }, [applyLiveStoreList]);

  useEffect(() => {
    void loadStoresAndCategories();
  }, [loadStoresAndCategories, isOnline]);

  const refreshDeveloperBanners = useCallback(async () => {
    try {
      const list = await getAllDeveloperBannersForConsumer({ preferServer: isOnline });
      setRawDeveloperBanners(
        Array.isArray(list) ? list.filter((b) => Boolean(b && isSafeAdBannerUrl(b.imageUrl))) : []
      );
    } catch {
      // Keep previously loaded developer banners safely
    }
  }, [isOnline]);

  useEffect(() => {
    void refreshDeveloperBanners();
  }, [refreshDeveloperBanners]);

  useEffect(() => {
    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (detail && detail.topic === 'store') {
        void silentRefreshStores();
      } else if (detail && detail.topic === 'ads') {
        void refreshDeveloperBanners();
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    if (!isOnline) {
      return () => {
        window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      };
    }

    const unsubPublicSse = subscribeToPublicStoresEvents((detail) => {
      if (detail.storeId && typeof detail.isOpen === 'boolean') {
        const targetId = Number(detail.storeId);
        const openFlag = detail.isOpen;
        setAllStores((prev) =>
          prev.map((s) => (s.id === targetId ? { ...s, isOpen: openFlag } : s))
        );
        setNearbyResults((prev) =>
          prev.map((item) =>
            item.store.id === targetId
              ? { ...item, store: { ...item.store, isOpen: openFlag } }
              : item
          )
        );
      }
      void silentRefreshStores();
    });

    let unsubFsStores: () => void = () => {};
    let unsubFsDevAds: () => void = () => {};
    if (isFirebaseConfigured) {
      unsubFsStores = subscribeStoresInFirestore((fsStores) => {
        if (fsStores.length > 0) {
          applyLiveStoreList(fsStores);
        } else {
          void silentRefreshStores();
        }
      });
      try {
        unsubFsDevAds = subscribeDeveloperAdsInFirestore((payload) => {
          const valid = Array.isArray(payload?.banners)
            ? payload.banners.filter((b) => Boolean(b && isSafeAdBannerUrl(b.imageUrl)))
            : [];
          setRawDeveloperBanners(valid);
        });
      } catch {
        // Safe fallback if listener cannot attach
      }
    }

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      unsubPublicSse();
      unsubFsStores();
      unsubFsDevAds();
    };
  }, [isOnline, applyLiveStoreList, silentRefreshStores, refreshDeveloperBanners]);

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

  const activeHeroBanners = useMemo(() => {
    const nearbyStores = nearbyResults.map((item) => item.store);
    const deduped = new Map<string, AdBannerRecord>();
    for (const banner of rawDeveloperBanners) {
      if (!banner || !isSafeAdBannerUrl(banner.imageUrl)) continue;
      if (
        !doesDeveloperAdMatchConsumerContext(banner, {
          categoryFilter,
          provinceFilter,
          cityFilter,
          selectedStore,
          nearbyStores,
          activeStores: filteredManualStores,
        })
      ) {
        continue;
      }
      const key = `dev_${banner.id}::${banner.imageUrl}`;
      if (failedBannerKeys[key]) continue;
      deduped.set(`${resolveRecordBrandKey(banner)}::${banner.slotNumber}`, banner);
    }

    const orderedDevBanners = interleaveAdsFairlyByBrand(Array.from(deduped.values()), {
      scopeKey: `consumer_home_hero_${selectedStore?.id || 'global'}`,
      advanceRotation: false,
    });

    return orderedDevBanners.map((b, idx) => {
      const safeBrand = typeof b.brandName === 'string' ? b.brandName.trim() : '';
      return {
        key: `dev_${b.id}::${b.imageUrl}`,
        src: b.imageUrl.trim(),
        alt: safeBrand ? `${safeBrand} — Promo Duluin ${idx + 1}` : `Promo Duluin ${idx + 1}`,
        label: safeBrand || `Promo Duluin ${idx + 1}`,
      };
    });
  }, [
    rawDeveloperBanners,
    categoryFilter,
    provinceFilter,
    cityFilter,
    selectedStore,
    nearbyResults,
    filteredManualStores,
    failedBannerKeys,
  ]);

  useEffect(() => {
    setHeroBannerIdx(0);
    setPreviewBannerIdx((prev) =>
      prev !== null && prev >= activeHeroBanners.length ? null : prev
    );
  }, [activeHeroBanners.length]);

  useEffect(() => {
    if (activeSection !== 'home' || previewBannerIdx !== null || activeHeroBanners.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroBannerIdx((prev) => (prev + 1) % activeHeroBanners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeSection, previewBannerIdx, activeHeroBanners.length]);

  const safeHeroIdx =
    activeHeroBanners.length > 0
      ? Math.min(Math.max(0, heroBannerIdx), activeHeroBanners.length - 1)
      : 0;
  const activeHeroBanner = activeHeroBanners[safeHeroIdx] || null;

  const handleFindNearby = useCallback(() => {
    setNearbyError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyError('errNoGpsSupport');
      return;
    }

    setLocatingNearby(true);

    const onPositionSuccess = async (position: GeolocationPosition) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      saveCachedGpsCoords(lat, lng);
      setNearbyCoords({ lat, lng });
      setStorePage(1);
      try {
        const nearest = await dataRepository.findNearestStores(lat, lng, 20);
        setNearbyResults(nearest);
        if (nearest.length === 0) {
          setNearbyError('errNoNearbyStores');
        }
      } catch {
        setNearbyError('errNearbyCalc');
      } finally {
        setLocatingNearby(false);
      }
    };

    const onPositionError = (err: GeolocationPositionError) => {
      setLocatingNearby(false);
      if (err.code === err.PERMISSION_DENIED) {
        setNearbyError('errGpsDenied');
      } else {
        setNearbyError('errGpsUnavailable');
      }
    };

    try {
      navigator.geolocation.getCurrentPosition(
        onPositionSuccess,
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            onPositionError(err);
            return;
          }
          // Stage 2 fallback: indoor/network location if high-accuracy GPS times out
          try {
            navigator.geolocation.getCurrentPosition(
              onPositionSuccess,
              onPositionError,
              { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
            );
          } catch {
            setLocatingNearby(false);
            setNearbyError('errGpsUnavailable');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } catch {
      setLocatingNearby(false);
      setNearbyError('errGpsUnavailable');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const warmNearbyIfGpsGranted = async () => {
      const gpsState = await checkGeolocationPermissionState();
      if (!active || gpsState !== 'granted') return;
      const cached = getCachedGpsCoords(10 * 60 * 1000);
      if (cached) {
        setNearbyCoords({ lat: cached.lat, lng: cached.lng });
        try {
          const nearest = await dataRepository.findNearestStores(cached.lat, cached.lng, 20);
          if (active && nearest.length > 0) {
            setNearbyResults(nearest);
          }
        } catch {
          // Ignore silent pre-warm errors
        }
      }
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              if (!active) return;
              const lat = pos.coords.latitude;
              const lng = pos.coords.longitude;
              saveCachedGpsCoords(lat, lng);
              setNearbyCoords({ lat, lng });
              try {
                const nearest = await dataRepository.findNearestStores(lat, lng, 20);
                if (active) setNearbyResults(nearest);
              } catch {
                // Ignore
              }
            },
            () => {
              // Silent ignore on background warm-up
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
          );
        } catch {
          // Silent ignore if iframe Permissions-Policy blocks geolocation
        }
      }
    };
    void warmNearbyIfGpsGranted();
    return () => {
      active = false;
    };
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
    `${copy.helloPrefix}, ${consumer.name} · ${consumer.phone}`;

  const visibleCategories = categories.slice(0, 6);

  const resolveNearbyErrText = (key: string): string => {
    if (key === 'errNoGpsSupport') return copy.errNoGpsSupport;
    if (key === 'errNoNearbyStores') return copy.errNoNearbyStores;
    if (key === 'errNearbyCalc') return copy.errNearbyCalc;
    if (key === 'errGpsDenied') return copy.errGpsDenied;
    if (key === 'errGpsUnavailable') return copy.errGpsUnavailable;
    return key;
  };

  const totalManualPages = Math.max(1, Math.ceil(filteredManualStores.length / STORES_PER_PAGE));
  const safeManualPage = Math.min(storePage, totalManualPages);
  const paginatedManualStores = useMemo(
    () =>
      filteredManualStores.slice(
        (safeManualPage - 1) * STORES_PER_PAGE,
        safeManualPage * STORES_PER_PAGE
      ),
    [filteredManualStores, safeManualPage]
  );

  const totalNearbyPages = Math.max(1, Math.ceil(nearbyResults.length / STORES_PER_PAGE));
  const safeNearbyPage = Math.min(storePage, totalNearbyPages);
  const paginatedNearbyResults = useMemo(
    () =>
      nearbyResults.slice(
        (safeNearbyPage - 1) * STORES_PER_PAGE,
        safeNearbyPage * STORES_PER_PAGE
      ),
    [nearbyResults, safeNearbyPage]
  );

  const openStoresCount = useMemo(
    () => filteredManualStores.filter((s) => s.isOpen !== false).length,
    [filteredManualStores]
  );

  const priorityNearbyHomeCards = useMemo(() => {
    if (nearbyResults.length > 0) {
      return nearbyResults.slice(0, 6).map(({ store, distanceKm }) => ({
        store,
        distanceLabel: formatDistanceLabel(distanceKm),
      }));
    }
    const sorted = [...filteredManualStores].sort((a, b) => {
      const aOpen = a.isOpen !== false ? 0 : 1;
      const bOpen = b.isOpen !== false ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return a.name.localeCompare(b.name, 'id');
    });
    return sorted.slice(0, 6).map((store) => ({
      store,
      distanceLabel: store.city || store.province || '',
    }));
  }, [nearbyResults, filteredManualStores]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F7F5F2] overflow-x-clip">
      {/* 1. PREMIUM MAROON GRADIENT HEADER + ELEGANT WHITE SEARCH BAR (VOICE ONLY, NO BARCODE) */}
      <header className="relative z-50 w-full bg-gradient-to-br from-[#A51D26] via-[#8F161E] to-[#741118] text-white rounded-b-[28px] overflow-visible shadow-[0_10px_28px_rgba(116,17,24,0.22)]">
        <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 pb-4 sm:pb-5 space-y-3">
          {/* Top Row: Location & Consumer Account | Language (z-50) + Bell + Profile/Settings */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('nearby');
                setActiveSection('stores');
                if (!locatingNearby) {
                  handleFindNearby();
                }
              }}
              title={copy.findNearbyBtn}
              className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-white/14 group-hover:bg-white/22 border border-white/20 text-white flex items-center justify-center shrink-0 transition-colors">
                <MapPin className="w-4 h-4" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-medium text-white/80 leading-tight">
                  {copy.headerLocLabel}
                </p>
                <p className="font-display text-xs sm:text-sm font-bold text-white leading-snug truncate">
                  {locationSubtitle}
                </p>
              </div>
            </button>

            <div className="relative z-50 flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageSwitcher />
              <button
                type="button"
                onClick={() => setActiveSection('orders')}
                aria-label={copy.runningOrdersTitle}
                title={copy.runningOrdersTitle}
                className="relative w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Bell className="w-4 h-4" strokeWidth={2} />
                {trackedOrdersCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300 ring-2 ring-[#8F161E]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                aria-label={copy.accountProfileAria}
                title={copy.accountProfileAria}
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Search Row: Curved White Search Input (Search + Voice Mic ONLY, no Barcode) + Filter Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={2}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchFilter(val);
                  if (mode !== 'manual') setMode('manual');
                  if (val.trim()) setActiveSection('stores');
                }}
                placeholder={copy.searchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-16 py-2 rounded-2xl bg-white border border-white/80 text-xs sm:text-sm text-[#1C1917] placeholder:text-[#8A847D] shadow-[0_6px_18px_rgba(28,25,23,0.14)] focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                {searchFilter && (
                  <button
                    type="button"
                    onClick={() => setSearchFilter('')}
                    aria-label={copy.clearSearchAria}
                    className="w-7 h-7 rounded-full hover:bg-stone-100 text-[#78716C] hover:text-[#1C1917] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleVoiceSearch}
                  aria-label={isVoiceListening ? 'Hentikan pencarian suara' : 'Cari dengan suara'}
                  title={isVoiceListening ? 'Mendengarkan suara...' : 'Cari dengan suara'}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                    isVoiceListening
                      ? 'bg-[#9E1B24] text-white'
                      : 'text-[#57534E] hover:bg-stone-100 hover:text-[#9E1B24]'
                  }`}
                >
                  {isVoiceListening ? (
                    <MicOff className="w-4 h-4" strokeWidth={2} />
                  ) : (
                    <Mic className="w-4 h-4" strokeWidth={2} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              aria-label={copy.filterBtnAria}
              className={`relative w-[44px] min-h-[44px] sm:w-auto sm:px-3.5 rounded-2xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-[0_6px_18px_rgba(28,25,23,0.14)] ${
                filterDrawerOpen || activeFilterCount > 0
                  ? 'bg-[#FDEEEF] border-[#F2C6CA] text-[#7F151C]'
                  : 'bg-white border-white/80 text-[#292524] hover:bg-[#FCFBF9]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-[#1C1917]" strokeWidth={2} />
              <span className="hidden sm:inline text-[#1C1917]">{copy.filterLabel}</span>
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 rounded-full bg-[#9E1B24] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-[#8F161E]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {voiceFeedback && (
            <p className="text-[11px] font-medium text-white/90 px-1">{voiceFeedback}</p>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 space-y-4 overflow-x-clip">
        <NotificationPermissionBanner
          role="consumer"
          phone={consumer.phone}
          compact
        />

        {/* TAB 1: BERANDA KONSUMEN */}
        {activeSection === 'home' && (
          <div className="space-y-4">
            {/* 2. SLOT BANNER "BELANJA TANPA ANTRE, DULUIN AJA!" (OFFICIAL LOGO + LOCKED 16:9 DEV-ONLY BANNER) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <DuluinLogoMark className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                  <h1 className="font-display text-sm sm:text-base font-extrabold text-[#1C1917] leading-tight truncate">
                    {copy.heroTitle}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('manual');
                    setActiveSection('stores');
                  }}
                  className="inline-flex items-center gap-0.5 text-xs font-bold text-[#9E1B24] hover:text-[#7F151C] shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>{copy.viewAllBtn}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                </button>
              </div>

              {/* Exclusive Single Pure 16:9 Developer Banner Slot (Hidden when no active developer banners) */}
              {activeHeroBanners.length > 0 && activeHeroBanner ? (
                <div className="w-full aspect-video rounded-2xl overflow-hidden relative bg-[#F6F3EE] shadow-[0_6px_20px_rgba(28,25,23,0.06)]">
                  <button
                    type="button"
                    onClick={() => setPreviewBannerIdx(safeHeroIdx)}
                    aria-label={activeHeroBanner.alt}
                    className="block w-full h-full p-0 m-0 border-0 bg-[#F6F3EE] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#9E1B24]"
                  >
                    <img
                      key={activeHeroBanner.key}
                      src={activeHeroBanner.src}
                      alt={activeHeroBanner.alt}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      onError={() => {
                        setFailedBannerKeys((prev) =>
                          prev[activeHeroBanner.key]
                            ? prev
                            : { ...prev, [activeHeroBanner.key]: true }
                        );
                      }}
                      className="w-full h-full object-contain block select-none"
                    />
                  </button>

                  {activeHeroBanners.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHeroBannerIdx(
                            (prev) =>
                              (prev - 1 + activeHeroBanners.length) % activeHeroBanners.length
                          );
                        }}
                        aria-label="Sebelumnya"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-[0_3px_10px_rgba(28,25,23,0.16)] cursor-pointer transition-all"
                      >
                        <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHeroBannerIdx((prev) => (prev + 1) % activeHeroBanners.length);
                        }}
                        aria-label="Berikutnya"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-[0_3px_10px_rgba(28,25,23,0.16)] cursor-pointer transition-all"
                      >
                        <ChevronRight className="w-4 h-4" strokeWidth={2.2} />
                      </button>

                      <div className="absolute inset-x-0 bottom-2 z-10 flex items-center justify-center pointer-events-none">
                        <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-900/45 backdrop-blur-xs">
                          <span className="text-[10px] font-bold text-white leading-none tabular-nums pr-0.5">
                            {safeHeroIdx + 1}/{activeHeroBanners.length}
                          </span>
                          {activeHeroBanners.map((item, idx) => (
                            <button
                              key={item.key}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHeroBannerIdx(idx);
                              }}
                              aria-label={`Banner ${idx + 1}`}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                idx === safeHeroIdx
                                  ? 'w-4 bg-white'
                                  : 'w-1.5 bg-white/55 hover:bg-white/90'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </section>

            {/* 3. GRID KATEGORI BELANJA (2 BARIS x 4 KOLOM, IKON MODERN PASTEL LEMBUT) */}
            <section
              aria-label={copy.businessCatLabel}
              className="grid grid-cols-4 gap-2 sm:gap-3"
            >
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
                      setActiveSection('stores');
                    }}
                    className={`group rounded-2xl bg-white border p-2.5 sm:p-3.5 flex flex-col items-center justify-start gap-2 text-center cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_3px_12px_rgba(28,25,23,0.04)] ${
                      active
                        ? 'border-[#9E1B24] ring-2 ring-[#9E1B24]/15'
                        : 'border-[#ECE7E1] hover:border-[#DED6CC]'
                    }`}
                  >
                    <span
                      className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full border flex items-center justify-center transition-transform group-hover:scale-105 ${visual.bg}`}
                    >
                      {visual.icon}
                    </span>
                    <span
                      className={`text-[10.5px] sm:text-xs font-bold leading-tight line-clamp-2 break-words w-full ${
                        active ? 'text-[#9E1B24]' : 'text-[#292524]'
                      }`}
                    >
                      {localizeBusinessCategoryName(cat.name, language)}
                    </span>
                  </button>
                );
              })}

              {/* Tile 7: Toko Terdekat (Teal Pastel, replaces Jalur Prioritas) */}
              <button
                type="button"
                onClick={() => {
                  setMode('nearby');
                  setActiveSection('stores');
                  if (!locatingNearby) {
                    handleFindNearby();
                  }
                }}
                className={`group rounded-2xl bg-white border p-2.5 sm:p-3.5 flex flex-col items-center justify-start gap-2 text-center cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_3px_12px_rgba(28,25,23,0.04)] ${
                  mode === 'nearby'
                    ? 'border-[#0F766E] ring-2 ring-[#0F766E]/15'
                    : 'border-[#ECE7E1] hover:border-[#DED6CC]'
                }`}
              >
                <span className="w-12 h-12 sm:w-13 sm:h-13 rounded-full border bg-[#E5F7F5] border-[#C4ECE7] text-[#0F766E] flex items-center justify-center transition-transform group-hover:scale-105">
                  <MapPin className="w-5.5 h-5.5" strokeWidth={2.1} />
                </span>
                <span
                  className={`text-[10.5px] sm:text-xs font-bold leading-tight line-clamp-2 w-full ${
                    mode === 'nearby' ? 'text-[#0F766E]' : 'text-[#292524]'
                  }`}
                >
                  {copy.priorityLaneTile}
                </span>
              </button>

              {/* Tile 8: Semua Toko (Neutral Gray Pastel) */}
              <button
                type="button"
                onClick={() => {
                  setMode('manual');
                  handleResetFilters();
                  setActiveSection('stores');
                }}
                className="group rounded-2xl bg-white border border-[#ECE7E1] hover:border-[#DED6CC] p-2.5 sm:p-3.5 flex flex-col items-center justify-start gap-2 text-center cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_3px_12px_rgba(28,25,23,0.04)]"
              >
                <span className="w-12 h-12 sm:w-13 sm:h-13 rounded-full border bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563] flex items-center justify-center transition-transform group-hover:scale-105">
                  <LayoutGrid className="w-5.5 h-5.5" strokeWidth={2} />
                </span>
                <span className="text-[10.5px] sm:text-xs font-bold leading-tight line-clamp-2 text-[#292524] w-full">
                  {copy.allStoresTile}
                </span>
              </button>
            </section>

            {/* 4. KARTU STATUS / INFORMASI MENENGAH (DUA KOLOM SEJAJAR) */}
            <section className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {/* Kartu Kiri: Toko Terdekat */}
              <button
                type="button"
                onClick={() => {
                  setMode('nearby');
                  setActiveSection('stores');
                  if (!locatingNearby) {
                    handleFindNearby();
                  }
                }}
                className="group rounded-2xl bg-white hover:bg-[#FCFBF9] border border-[#ECE7E1] hover:border-[#D9A7AB] p-3.5 text-left flex flex-col justify-between gap-2.5 shadow-[0_4px_14px_rgba(28,25,23,0.04)] cursor-pointer transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-xs sm:text-sm font-extrabold text-[#1C1917] leading-snug truncate">
                      Toko Terdekat
                    </p>
                    <p className="text-[11px] text-[#78716C] font-medium leading-snug truncate mt-0.5">
                      Dari jarak Anda
                    </p>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#9E1B24] shrink-0 mt-0.5 group-hover:translate-x-0.5 transition-transform"
                    strokeWidth={2.2}
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#15803D] min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                  <span className="truncate tabular-nums">
                    {openStoresCount > 0 ? openStoresCount : filteredManualStores.length} Toko siap melayani
                  </span>
                </div>
              </button>

              {/* Kartu Kanan: Pesanan Berjalan */}
              <button
                type="button"
                onClick={() => setActiveSection('orders')}
                className="group rounded-2xl bg-white hover:bg-[#FCFBF9] border border-[#ECE7E1] hover:border-[#D9A7AB] p-3.5 text-left flex flex-col justify-between gap-2.5 shadow-[0_4px_14px_rgba(28,25,23,0.04)] cursor-pointer transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-xs sm:text-sm font-extrabold text-[#1C1917] leading-snug truncate">
                      {copy.runningOrdersTitle}
                    </p>
                    <p className="text-[11px] text-[#78716C] font-medium leading-snug truncate mt-0.5">
                      Cek status antrean
                    </p>
                  </div>
                  <ClipboardList
                    className="w-4.5 h-4.5 text-[#9E1B24] shrink-0 mt-0.5"
                    strokeWidth={2}
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#44403C] min-w-0">
                  <Clock className="w-3.5 h-3.5 text-[#9E1B24] shrink-0" strokeWidth={2} />
                  <span className="truncate tabular-nums">
                    {trackedOrdersCount > 0
                      ? `${trackedOrdersCount} Pesanan Diproses`
                      : 'Pantau antrean aktif'}
                  </span>
                </div>
              </button>
            </section>

            {/* 5. SECTION TOKO PRIORITAS TERDEKAT (TANPA PROMO SPESIAL HARI INI) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1C1917] leading-tight">
                  Toko Prioritas Terdekat
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMode(nearbyResults.length > 0 ? 'nearby' : 'manual');
                    setActiveSection('stores');
                  }}
                  className="inline-flex items-center gap-0.5 text-xs font-bold text-[#9E1B24] hover:text-[#7F151C] shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>{copy.viewAllBtn}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                </button>
              </div>

              {loadingManual && priorityNearbyHomeCards.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[1, 2].map((skeletonId) => (
                    <div
                      key={skeletonId}
                      className="h-28 rounded-2xl bg-white border border-[#ECE7E1] animate-pulse"
                    />
                  ))}
                </div>
              ) : priorityNearbyHomeCards.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#ECE7E1] p-5 text-center space-y-2 shadow-[0_3px_12px_rgba(28,25,23,0.03)]">
                  <p className="text-xs font-bold text-[#44403C]">{copy.emptyFilterTitle}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('manual');
                      handleResetFilters();
                      setActiveSection('stores');
                    }}
                    className="text-xs font-bold text-[#9E1B24] hover:underline cursor-pointer"
                  >
                    {copy.showAllStoresBtn}
                  </button>
                </div>
              ) : (
                <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 snap-x">
                  {priorityNearbyHomeCards.map(({ store, distanceLabel }) => {
                    const isStoreOpen = store.isOpen !== false;
                    const categoryText = store.businessCategory
                      ? localizeBusinessCategoryName(store.businessCategory, language)
                      : copy.dailyStoreFallback;
                    const initials = store.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || '')
                      .join('');

                    return (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => onSelectStore(store)}
                        className={`group w-[260px] sm:w-[285px] shrink-0 snap-start rounded-2xl border p-3.5 text-left flex flex-col justify-between gap-2.5 shadow-[0_4px_14px_rgba(28,25,23,0.04)] cursor-pointer transition-all hover:-translate-y-0.5 ${
                          isStoreOpen
                            ? 'bg-white border-[#ECE7E1] hover:border-[#D9A7AB]'
                            : 'bg-stone-100/90 border-stone-200 grayscale opacity-85'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl border flex flex-col items-center justify-center shrink-0 font-display font-black text-xs ${
                              isStoreOpen
                                ? 'bg-[#FDF4F4] border-[#F4D5D7] text-[#9E1B24]'
                                : 'bg-stone-200 border-stone-300 text-stone-600'
                            }`}
                          >
                            <span>{initials || 'DL'}</span>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#1C1917] leading-snug truncate">
                              {store.name}
                            </h3>
                            <div className="flex items-center flex-wrap gap-1 text-[11px] text-[#57534E] font-medium">
                              <span className="inline-flex items-center gap-0.5 text-[#1C1917] font-bold tabular-nums">
                                <Star
                                  className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0"
                                  strokeWidth={2}
                                />
                                <span>4.9</span>
                              </span>
                              {distanceLabel && (
                                <>
                                  <span className="text-stone-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="truncate max-w-[95px] tabular-nums">
                                    {distanceLabel}
                                  </span>
                                </>
                              )}
                              <span className="text-stone-300" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={
                                  isStoreOpen
                                    ? 'font-bold text-emerald-700'
                                    : 'font-bold text-stone-500'
                                }
                              >
                                {isStoreOpen ? 'Buka' : 'Tutup'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F3EFEA]">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9E1B24] truncate">
                            <DuluinLogoMark className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Belanja Tanpa Antre</span>
                          </span>
                          <span className="text-[10.5px] font-semibold text-[#78716C] truncate max-w-[90px]">
                            {categoryText}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: PESANAN AKTIF */}
        {activeSection === 'orders' && (
          <ConsumerOrderTrackerSection
            storesList={allStores}
            whatsappNumber={consumer.phone}
            focusReceiptNumber={focusReceiptNumber}
            title={copy.runningOrdersTitle}
            onOpenStore={(sid) => {
              const found = allStores.find((s) => s.id === sid);
              if (found) onSelectStore(found);
            }}
          />
        )}

        {/* TAB 2: DAFTAR TOKO (Paginated, clean non-overlapping viewport fit) */}
        {activeSection === 'stores' && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2 px-0.5">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] leading-snug break-words">
                  {mode === 'nearby'
                    ? copy.sectionTitleNearby
                    : categoryFilter
                      ? copy.sectionTitleCategory(localizeBusinessCategoryName(categoryFilter, language))
                      : copy.sectionTitleAll}
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  {mode === 'nearby'
                    ? nearbyCoords
                      ? copy.gpsCoordsPrefix(nearbyCoords.lat.toFixed(4), nearbyCoords.lng.toFixed(4))
                      : copy.nearbySubtitle
                    : copy.manualSubtitle(filteredManualStores.length)}
                </p>
              </div>

              {mode === 'nearby' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={locatingNearby}
                    onClick={handleFindNearby}
                    className="text-xs font-extrabold text-[#7F151C] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Crosshair className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>{locatingNearby ? copy.searchingGps : copy.refreshGps}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('manual')}
                    className="text-xs font-extrabold text-[#9E1B24] hover:underline cursor-pointer"
                  >
                    {copy.viewAllBtn}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('nearby');
                    if (!locatingNearby) {
                      handleFindNearby();
                    }
                  }}
                  className="text-xs font-extrabold text-[#9E1B24] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Crosshair className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{copy.findNearbyBtn}</span>
                </button>
              )}
            </div>

          {mode === 'manual' ? (
            <>
              {manualError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span>{manualError === 'errLoadStores' ? copy.errLoadStores : manualError}</span>
                </div>
              )}

              {loadingManual ? (
                <div className="bg-[#FCFBF9] rounded-2xl border border-[#E5DFD6] p-10 text-center space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#9E1B24] mx-auto" />
                  <p className="text-sm font-semibold text-[#57534E]">{copy.loadingActiveStores}</p>
                </div>
              ) : filteredManualStores.length === 0 ? (
                <div className="bg-[#FCFBF9] rounded-2xl border border-[#E5DFD6] p-8 text-center space-y-3">
                  <Store className="w-10 h-10 text-[#9E1B24]/70 mx-auto" strokeWidth={1.8} />
                  <p className="font-display text-base sm:text-lg font-extrabold text-[#1C1917]">
                    {copy.emptyFilterTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#57534E] max-w-md mx-auto">
                    {copy.emptyFilterDesc}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#F9ECEC] hover:bg-[#F2D9DB] border border-[#D9A7AB] text-xs sm:text-sm font-bold text-[#7F151C] cursor-pointer"
                  >
                    {copy.showAllStoresBtn}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {paginatedManualStores.map((store) => {
                    const isStoreOpen = store.isOpen !== false;
                    return (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => onSelectStore(store)}
                        className={`w-full group text-left rounded-2xl border p-3 sm:p-3.5 shadow-[0_4px_14px_rgba(28,25,23,0.04)] flex items-center gap-3 transition-all cursor-pointer ${
                          isStoreOpen
                            ? 'bg-[#FCFBF9] hover:bg-white border-[#E5DFD6] hover:border-[#D9A7AB]'
                            : 'bg-stone-100/85 hover:bg-stone-100 border-stone-200'
                        }`}
                      >
                        <StoreAisleThumbnail accent="emerald" isClosed={!isStoreOpen} />

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1C1917] leading-snug break-words">
                              {store.name}
                            </h3>
                            {store.isBranch && store.branchLabel && (
                              <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                {store.branchLabel}
                              </span>
                            )}
                          </div>

                          {(store.city || store.province || store.address) && (
                            <p className="text-[11px] text-[#57534E] flex items-center gap-1 leading-snug truncate">
                              <Building2 className="w-3 h-3 text-[#78716C] shrink-0" strokeWidth={2} />
                              <span className="truncate">
                                {[store.address, store.city, store.province]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </p>
                          )}

                          {isStoreOpen ? (
                            <p className="text-[11px] font-bold text-emerald-700 flex flex-wrap items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={2} />
                              <span>{copy.storeStatusOpen}</span>
                              <span className="text-[#D6D3D1]">·</span>
                              <span className="font-semibold text-[#57534E]">
                                {copy.priorityActiveBadge}
                              </span>
                            </p>
                          ) : (
                            <p className="text-[11px] font-bold text-stone-600 flex items-center gap-1">
                              <Clock className="w-3 h-3 shrink-0 text-stone-500" strokeWidth={2} />
                              <span>{copy.storeStatusClosed}</span>
                            </p>
                          )}

                          <div className="pt-0.5 flex items-center justify-between gap-2">
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-[#EFECE6] text-[#7F151C] text-[10px] font-bold truncate">
                              {store.businessCategory
                                ? localizeBusinessCategoryName(store.businessCategory, language)
                                : copy.dailyStoreFallback}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9E1B24] shrink-0">
                              <span>{copy.shopBtn}</span>
                              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={2} />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {totalManualPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={safeManualPage <= 1}
                        onClick={() => setStorePage((p) => Math.max(1, p - 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FCFBF9] border border-[#E5DFD6] text-xs font-bold text-[#7F151C] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="text-xs font-bold text-[#57534E] tabular-nums">
                        {safeManualPage} / {totalManualPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeManualPage >= totalManualPages}
                        onClick={() => setStorePage((p) => Math.min(totalManualPages, p + 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FCFBF9] border border-[#E5DFD6] text-xs font-bold text-[#7F151C] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {nearbyError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" strokeWidth={2} />
                    <span>{resolveNearbyErrText(nearbyError)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('manual')}
                    className="min-h-[36px] px-4 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs cursor-pointer shrink-0"
                  >
                    {copy.seeAllStoresBtn}
                  </button>
                </div>
              )}

              {locatingNearby ? (
                <div className="bg-[#FCFBF9] rounded-2xl border border-[#E5DFD6] p-10 text-center space-y-2">
                  <Loader2 className="w-8 h-8 animate-spin text-[#9E1B24] mx-auto" />
                  <p className="text-sm font-semibold text-[#57534E]">
                    {copy.searching5Nearest}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {paginatedNearbyResults.map(({ store, distanceKm }, idx) => {
                    const isStoreOpen = store.isOpen !== false;
                    const rank = (safeNearbyPage - 1) * STORES_PER_PAGE + idx + 1;
                    return (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => onSelectStore(store)}
                        className={`w-full group text-left rounded-2xl border p-3 sm:p-3.5 shadow-[0_4px_14px_rgba(28,25,23,0.04)] flex items-center gap-3 transition-all cursor-pointer ${
                          isStoreOpen
                            ? 'bg-[#FCFBF9] hover:bg-white border-[#E5DFD6] hover:border-[#D9A7AB]'
                            : 'bg-stone-100/85 hover:bg-stone-100 border-stone-200'
                        }`}
                      >
                        <StoreAisleThumbnail accent="emerald" isClosed={!isStoreOpen} />

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1C1917] leading-snug break-words">
                              {store.name}
                            </h3>
                            <span className="px-2 py-0.5 rounded-lg bg-[#F9ECEC] text-[#7F151C] text-[10px] font-extrabold tabular-nums">
                              #{rank} · {formatDistanceLabel(distanceKm)}
                            </span>
                          </div>

                          {(store.address || store.city || store.province) && (
                            <p className="text-[11px] text-[#57534E] flex items-center gap-1 leading-snug truncate">
                              <MapPin className="w-3 h-3 text-[#9E1B24] shrink-0" strokeWidth={2} />
                              <span className="truncate">
                                {[store.address, store.city, store.province]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </p>
                          )}

                          {isStoreOpen ? (
                            <p className="text-[11px] font-bold text-emerald-700 flex flex-wrap items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={2} />
                              <span>{copy.storeStatusOpen}</span>
                              <span className="text-[#D6D3D1]">·</span>
                              <span className="font-semibold text-[#57534E]">
                                {copy.priorityActiveBadge}
                              </span>
                            </p>
                          ) : (
                            <p className="text-[11px] font-bold text-stone-600 flex items-center gap-1">
                              <Clock className="w-3 h-3 shrink-0 text-stone-500" strokeWidth={2} />
                              <span>{copy.storeStatusClosed}</span>
                            </p>
                          )}

                          <div className="pt-0.5 flex items-center justify-between gap-2">
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-[#EFECE6] text-[#7F151C] text-[10px] font-bold truncate">
                              {store.businessCategory
                                ? localizeBusinessCategoryName(store.businessCategory, language)
                                : copy.dailyStoreFallback}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9E1B24] shrink-0">
                              <span>{copy.enterAndShopBtn}</span>
                              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={2} />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {totalNearbyPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={safeNearbyPage <= 1}
                        onClick={() => setStorePage((p) => Math.max(1, p - 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FCFBF9] border border-[#E5DFD6] text-xs font-bold text-[#7F151C] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="text-xs font-bold text-[#57534E] tabular-nums">
                        {safeNearbyPage} / {totalNearbyPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeNearbyPage >= totalNearbyPages}
                        onClick={() => setStorePage((p) => Math.min(totalNearbyPages, p + 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FCFBF9] border border-[#E5DFD6] text-xs font-bold text-[#7F151C] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
        )}
      </main>

      {/* FILTER MODAL SHEET */}
      {filterDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFilterDrawerOpen(false);
          }}
        >
          <div className="bg-[#FCFBF9] rounded-3xl max-w-md w-full border border-[#E5DFD6] p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#9E1B24]" strokeWidth={2} />
                <h3 className="font-display text-base font-extrabold text-[#1C1917]">
                  {copy.filterLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label={copy.modalCloseAria}
                className="w-8 h-8 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-[#57534E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#57534E] mb-1">
                  {copy.provinceLabel}
                </label>
                <select
                  value={provinceFilter}
                  onChange={(e) => {
                    setProvinceFilter(e.target.value);
                    setMode('manual');
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F6F3EE] border border-[#E5DFD6] text-xs sm:text-sm text-[#1C1917] focus:border-[#9E1B24] focus:outline-none"
                >
                  <option value="">{copy.allProvinces}</option>
                  {INDONESIA_PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#57534E] mb-1">
                  {copy.cityLabel}
                </label>
                <input
                  type="text"
                  value={cityFilter}
                  onChange={(e) => {
                    setCityFilter(e.target.value);
                    setMode('manual');
                  }}
                  placeholder={copy.cityPlaceholder}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F6F3EE] border border-[#E5DFD6] text-xs sm:text-sm text-[#1C1917] focus:border-[#9E1B24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#57534E] mb-1">
                  {copy.businessCatLabel}
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setMode('manual');
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F6F3EE] border border-[#E5DFD6] text-xs sm:text-sm text-[#1C1917] focus:border-[#9E1B24] focus:outline-none"
                >
                  <option value="">{copy.allCategories}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {localizeBusinessCategoryName(cat.name, language)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD6]">
              <div className="flex items-center gap-1.5">
                {(provinceFilter || cityFilter || categoryFilter || searchFilter) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-xs font-bold text-[#57534E] cursor-pointer"
                  >
                    {copy.resetFilterBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadStoresAndCategories()}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-[#F9ECEC] hover:bg-[#F2D9DB] border border-[#D9A7AB] text-xs font-bold text-[#7F151C] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{copy.refreshBtn}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveSection('stores');
                  setFilterDrawerOpen(false);
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white text-xs font-extrabold cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONSUMER PROFILE MODAL */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountModalOpen(false);
          }}
        >
          <div className="bg-[#FCFBF9] rounded-3xl max-w-sm w-full border border-[#E5DFD6] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <DuluinLogoMark className="w-8 h-8" />
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#1C1917]">
                    {copy.modalTitle}
                  </h3>
                  <p className="text-[11px] text-[#7F151C] font-bold">{copy.modalFreeForever}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label={copy.modalCloseAria}
                className="w-8 h-8 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-[#57534E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F6F3EE] border border-[#E5DFD6] p-3.5 space-y-1.5 text-xs">
              <p className="text-[#57534E]">{copy.modalFullName}</p>
              <p className="font-bold text-sm text-[#1C1917]">{consumer.name}</p>
              <p className="text-[#57534E] pt-1">{copy.modalPhone}</p>
              <p className="font-mono font-bold text-sm text-[#1C1917]">{consumer.phone}</p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-xs font-bold text-[#292524] cursor-pointer"
              >
                {copy.modalCloseBtn}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{copy.modalSignOutBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BANNER FULL-SIZE LIGHTBOX PREVIEW */}
      {previewBannerIdx !== null && activeHeroBanners[previewBannerIdx] && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewBannerIdx(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#FCFBF9] border border-[#E5DFD6] shadow-2xl p-2.5 sm:p-3.5 space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-xs sm:text-sm font-extrabold text-[#1C1917] truncate">
                {activeHeroBanners[previewBannerIdx].label}
              </p>
              <button
                type="button"
                onClick={() => setPreviewBannerIdx(null)}
                aria-label={copy.modalCloseAria}
                className="w-8 h-8 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-[#292524] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            <div className="w-full aspect-[16/9] sm:aspect-[3/2] rounded-xl overflow-hidden border border-[#E5DFD6] bg-white flex items-center justify-center">
              <img
                src={activeHeroBanners[previewBannerIdx].src}
                alt={activeHeroBanners[previewBannerIdx].alt}
                referrerPolicy="no-referrer"
                onError={() => {
                  const failedKey = activeHeroBanners[previewBannerIdx]?.key;
                  if (failedKey) {
                    setFailedBannerKeys((prev) =>
                      prev[failedKey] ? prev : { ...prev, [failedKey]: true }
                    );
                  }
                }}
                className="w-full h-full object-contain object-center"
              />
            </div>

            {activeHeroBanners.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {activeHeroBanners.map((banner, idx) => (
                    <button
                      key={banner.key}
                      type="button"
                      onClick={() => {
                        setPreviewBannerIdx(idx);
                        setHeroBannerIdx(idx);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer shrink-0 tabular-nums ${
                        idx === previewBannerIdx
                          ? 'bg-[#9E1B24] text-white'
                          : 'bg-[#EFECE6] text-[#7F151C] hover:bg-[#F9ECEC]'
                      }`}
                    >
                      {idx + 1} / {activeHeroBanners.length}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx =
                        (previewBannerIdx + activeHeroBanners.length - 1) %
                        activeHeroBanners.length;
                      setPreviewBannerIdx(nextIdx);
                      setHeroBannerIdx(nextIdx);
                    }}
                    aria-label="Sebelumnya"
                    className="w-8 h-8 rounded-xl bg-[#EFECE6] hover:bg-[#F9ECEC] text-[#7F151C] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (previewBannerIdx + 1) % activeHeroBanners.length;
                      setPreviewBannerIdx(nextIdx);
                      setHeroBannerIdx(nextIdx);
                    }}
                    aria-label="Berikutnya"
                    className="w-8 h-8 rounded-xl bg-[#EFECE6] hover:bg-[#F9ECEC] text-[#7F151C] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={2} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. SLIM MODERN BOTTOM NAVIGATION BAR (Beranda | Toko | Pesanan | Akun) */}
      <nav
        aria-label={copy.navAriaLabel}
        className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#ECE7E1] shadow-[0_-4px_18px_rgba(28,25,23,0.05)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-xl mx-auto px-2 min-h-[58px] grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => {
              setActiveSection('home');
              setAccountModalOpen(false);
              setFilterDrawerOpen(false);
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeSection === 'home' && !accountModalOpen
                ? 'text-[#9E1B24] font-extrabold'
                : 'text-[#6B655E] hover:text-[#7F151C] font-semibold'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeSection === 'home' && !accountModalOpen ? 2.4 : 2} />
            <span className="text-[11px] leading-none">{copy.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('stores');
              setAccountModalOpen(false);
              setFilterDrawerOpen(false);
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeSection === 'stores' && !accountModalOpen
                ? 'text-[#9E1B24] font-extrabold'
                : 'text-[#6B655E] hover:text-[#7F151C] font-semibold'
            }`}
          >
            <Store className="w-5 h-5" strokeWidth={activeSection === 'stores' && !accountModalOpen ? 2.4 : 2} />
            <span className="text-[11px] leading-none">Toko</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('orders');
              setAccountModalOpen(false);
              setFilterDrawerOpen(false);
            }}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeSection === 'orders' && !accountModalOpen
                ? 'text-[#9E1B24] font-extrabold'
                : 'text-[#6B655E] hover:text-[#7F151C] font-semibold'
            }`}
          >
            <span className="relative">
              <ClipboardList
                className="w-5 h-5"
                strokeWidth={activeSection === 'orders' && !accountModalOpen ? 2.4 : 2}
              />
              {trackedOrdersCount > 0 && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#9E1B24] ring-2 ring-white" />
              )}
            </span>
            <span className="text-[11px] leading-none">Pesanan</span>
          </button>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              accountModalOpen
                ? 'text-[#9E1B24] font-extrabold'
                : 'text-[#6B655E] hover:text-[#7F151C] font-semibold'
            }`}
          >
            <User className="w-5 h-5" strokeWidth={accountModalOpen ? 2.4 : 2} />
            <span className="text-[11px] leading-none">{copy.navAccount}</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
