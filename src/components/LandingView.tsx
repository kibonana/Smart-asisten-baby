import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Download,
  Lock,
  MapPin,
  QrCode,
  Smartphone,
  Tag,
  X,
} from 'lucide-react';
import { buildStoreQrUrl, PLAY_STORE_URL } from '../config/appUrl';
import type { HomeAdsPayload, StorePublicInfo } from '../types';
import { ConsumerOrderTrackerSection } from './ConsumerOrderTrackerSection';
import { HomeAdBannerBar } from './HomeAdBannerBar';
import { DuluinLogoMark, PastelBagHeartIcon } from './MockupIcons';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';

interface LandingViewProps {
  selectedStore: StorePublicInfo | null;
  homeAds: HomeAdsPayload;
  isBarcodeConsumerMode?: boolean;
  sessionId?: string;
  whatsappNumber?: string;
  onSelectConsumer: () => void;
  onSelectStaff: () => void;
  onBackToStoreSelector?: () => void;
}

interface LandingCopy {
  chooseAnotherStore: string;
  officialStoreFallback: string;
  subtitleLine: string;
  welcomePrefix: string;
  welcomeFallback: string;
  heroDesc: string;
  shopBtnTitle: string;
  shopBtnSub: string;
  staffBtnTitle: string;
  staffBtnSub: string;
  barcodeBtnTitle: string;
  barcodeBtnSub: string;
  branchPrefix: string;
  freeAppTag: string;
  downloadAppBtn: string;
  activeOrdersTitle: (store: string) => string;
  barcodeModalSub: string;
  closeLabel: string;
  barcodeScanHint: (store: string) => string;
  officialLinkLabel: string;
  downloadingBtn: string;
  downloadBarcodeBtn: string;
  qrLoadError: string;
}

const LANDING_COPY: Record<AppLanguage, LandingCopy> = {
  id: {
    chooseAnotherStore: 'Pilih Toko Lain',
    officialStoreFallback: 'Toko Resmi Duluin',
    subtitleLine: 'Jalur prioritas belanja harian mu',
    welcomePrefix: 'Selamat Datang di',
    welcomeFallback: 'Jalur prioritas belanja harian mu',
    heroDesc: 'Pilih kebutuhan harian Anda langsung dari katalog toko, lanjutkan ke keranjang, dan selesaikan pesanan dengan cepat tanpa antre panjang.',
    shopBtnTitle: 'Mulai Belanja · Konsumen',
    shopBtnSub: 'Lihat Katalog & Pesan Produk',
    staffBtnTitle: 'Menu Pegawai / Toko',
    staffBtnSub: 'Katalog · Orderan · Owner',
    barcodeBtnTitle: 'Barcode Link Toko',
    barcodeBtnSub: 'Bagikan atau cetak QR toko agar pelanggan langsung masuk ke katalog toko ini',
    branchPrefix: 'Cabang',
    freeAppTag: 'Aplikasi Konsumen & Toko Gratis',
    downloadAppBtn: 'Download Aplikasi',
    activeOrdersTitle: (store) => `Pesanan Aktif Anda di ${store}`,
    barcodeModalSub: 'Akses langsung katalog toko',
    closeLabel: 'Tutup',
    barcodeScanHint: (store) => `Scan QR code ini agar pelanggan langsung membuka halaman katalog toko ${store} di Duluin.`,
    officialLinkLabel: 'Link Resmi Toko:',
    downloadingBtn: 'Mengunduh...',
    downloadBarcodeBtn: 'Download Barcode Link Toko',
    qrLoadError: 'Gagal memuat gambar QR',
  },
  en: {
    chooseAnotherStore: 'Choose Another Store',
    officialStoreFallback: 'Official Duluin Store',
    subtitleLine: 'Your daily shopping priority lane',
    welcomePrefix: 'Welcome to',
    welcomeFallback: 'Your daily shopping priority lane',
    heroDesc: 'Pick daily essentials straight from the store catalog, add to your cart, and check out fast without long queues.',
    shopBtnTitle: 'Start Shopping · Consumer',
    shopBtnSub: 'Browse Catalog & Order Products',
    staffBtnTitle: 'Staff / Store Menu',
    staffBtnSub: 'Catalog · Orders · Owner',
    barcodeBtnTitle: 'Store Barcode Link',
    barcodeBtnSub: 'Share or print store QR so shoppers open this catalog directly',
    branchPrefix: 'Branch',
    freeAppTag: 'Free Consumer & Store App',
    downloadAppBtn: 'Download App',
    activeOrdersTitle: (store) => `Your Active Orders at ${store}`,
    barcodeModalSub: 'Direct store catalog access',
    closeLabel: 'Close',
    barcodeScanHint: (store) => `Scan this QR code so shoppers open ${store}'s catalog page on Duluin directly.`,
    officialLinkLabel: 'Official Store Link:',
    downloadingBtn: 'Downloading...',
    downloadBarcodeBtn: 'Download Store Barcode',
    qrLoadError: 'Failed to load QR image',
  },
  de: {
    chooseAnotherStore: 'Anderes Geschäft wählen',
    officialStoreFallback: 'Offizieller Duluin-Shop',
    subtitleLine: 'Deine Prioritätsspur für den täglichen Einkauf',
    welcomePrefix: 'Willkommen bei',
    welcomeFallback: 'Deine Prioritätsspur für den täglichen Einkauf',
    heroDesc: 'Wählen Sie Ihren täglichen Bedarf direkt aus dem Katalog, legen Sie ihn in den Warenkorb und bestellen Sie schnell ohne lange Warteschlangen.',
    shopBtnTitle: 'Einkauf starten · Kunde',
    shopBtnSub: 'Katalog ansehen & bestellen',
    staffBtnTitle: 'Personal- / Shop-Menü',
    staffBtnSub: 'Katalog · Bestellungen · Inhaber',
    barcodeBtnTitle: 'Shop-QR-Code-Link',
    barcodeBtnSub: 'Teilen oder drucken Sie diesen QR-Code für direkten Katalogzugriff',
    branchPrefix: 'Filiale',
    freeAppTag: 'Kostenlose Kunden- & Shop-App',
    downloadAppBtn: 'App laden',
    activeOrdersTitle: (store) => `Ihre aktiven Bestellungen bei ${store}`,
    barcodeModalSub: 'Direkter Katalogzugriff',
    closeLabel: 'Schließen',
    barcodeScanHint: (store) => `Scannen Sie diesen QR-Code, damit Kunden direkt die Katalogseite von ${store} auf Duluin öffnen.`,
    officialLinkLabel: 'Offizieller Shop-Link:',
    downloadingBtn: 'Wird heruntergeladen...',
    downloadBarcodeBtn: 'Shop-QR-Code herunterladen',
    qrLoadError: 'QR-Bild konnte nicht geladen werden',
  },
  vi: {
    chooseAnotherStore: 'Chọn cửa hàng khác',
    officialStoreFallback: 'Cửa hàng chính thức Duluin',
    subtitleLine: 'Làn ưu tiên mua sắm hằng ngày của bạn',
    welcomePrefix: 'Chào mừng đến với',
    welcomeFallback: 'Làn ưu tiên mua sắm hằng ngày của bạn',
    heroDesc: 'Chọn nhu yếu phẩm trực tiếp từ danh mục cửa hàng, thêm vào giỏ và hoàn tất đơn nhanh chóng không cần xếp hàng dài.',
    shopBtnTitle: 'Bắt đầu mua · Khách hàng',
    shopBtnSub: 'Xem danh mục & Đặt hàng',
    staffBtnTitle: 'Menu Nhân viên / Cửa hàng',
    staffBtnSub: 'Danh mục · Đơn hàng · Chủ shop',
    barcodeBtnTitle: 'Mã QR Liên kết Cửa hàng',
    barcodeBtnSub: 'Chia sẻ hoặc in mã QR để khách hàng mở thẳng danh mục của cửa hàng này',
    branchPrefix: 'Chi nhánh',
    freeAppTag: 'Ứng dụng Khách & Cửa hàng Miễn phí',
    downloadAppBtn: 'Tải ứng dụng',
    activeOrdersTitle: (store) => `Đơn đang xử lý tại ${store}`,
    barcodeModalSub: 'Truy cập trực tiếp danh mục cửa hàng',
    closeLabel: 'Đóng',
    barcodeScanHint: (store) => `Quét mã QR này để khách hàng mở thẳng trang danh mục của ${store} trên Duluin.`,
    officialLinkLabel: 'Liên kết chính thức:',
    downloadingBtn: 'Đang tải xuống...',
    downloadBarcodeBtn: 'Tải mã QR cửa hàng',
    qrLoadError: 'Không thể tải ảnh QR',
  },
  tl: {
    chooseAnotherStore: 'Pumili ng Ibang Tindahan',
    officialStoreFallback: 'Opisyal na Tindahan ng Duluin',
    subtitleLine: 'Ang iyong priority lane sa araw-araw na pamimili',
    welcomePrefix: 'Maligayang pagdating sa',
    welcomeFallback: 'Ang iyong priority lane sa araw-araw na pamimili',
    heroDesc: 'Piliin ang araw-araw na pangangailangan mula sa katalogo, ilagay sa cart, at mag-checkout nang mabilis nang walang mahabang pila.',
    shopBtnTitle: 'Magsimulang Mamili · Mamimili',
    shopBtnSub: 'Tingnan ang Katalogo & Umorder',
    staffBtnTitle: 'Menu ng Staff / Tindahan',
    staffBtnSub: 'Katalogo · Mga Order · May-ari',
    barcodeBtnTitle: 'Barcode Link ng Tindahan',
    barcodeBtnSub: 'Ibahagi o i-print ang QR ng tindahan para direktang makapasok ang mga mamimili',
    branchPrefix: 'Sangay',
    freeAppTag: 'Libreng App para sa Mamimili at Tindahan',
    downloadAppBtn: 'I-download ang App',
    activeOrdersTitle: (store) => `Mga Aktibong Order Mo sa ${store}`,
    barcodeModalSub: 'Direktang access sa katalogo',
    closeLabel: 'Isara',
    barcodeScanHint: (store) => `I-scan ang QR code na ito upang direktang mabuksan ng mga mamimili ang katalogo ng ${store} sa Duluin.`,
    officialLinkLabel: 'Opisyal na Link ng Tindahan:',
    downloadingBtn: 'Dina-download...',
    downloadBarcodeBtn: 'I-download ang Barcode',
    qrLoadError: 'Hindi ma-load ang QR image',
  },
  ko: {
    chooseAnotherStore: '다른 매장 선택',
    officialStoreFallback: 'Duluin 공식 매장',
    subtitleLine: '매일 장보기를 위한 우선 패스트트랙',
    welcomePrefix: '환영합니다,',
    welcomeFallback: '매일 장보기를 위한 우선 패스트트랙',
    heroDesc: '매장 카탈로그에서 생필품을 바로 골라 장바구니에 담고, 긴 줄을 서지 않고 빠르게 주문하세요.',
    shopBtnTitle: '쇼핑 시작 · 소비자',
    shopBtnSub: '카탈로그 보기 및 상품 주문',
    staffBtnTitle: '직원 / 매장 메뉴',
    staffBtnSub: '카탈로그 · 주문 · 점주',
    barcodeBtnTitle: '매장 바코드 링크',
    barcodeBtnSub: '고객이 매장 카탈로그로 바로 들어올 수 있도록 QR 코드를 공유하거나 인쇄하세요',
    branchPrefix: '지점',
    freeAppTag: '소비자 및 매장 무료 앱',
    downloadAppBtn: '앱 다운로드',
    activeOrdersTitle: (store) => `${store} 진행 중인 주문`,
    barcodeModalSub: '매장 카탈로그 바로가기',
    closeLabel: '닫기',
    barcodeScanHint: (store) => `이 QR 코드를 스캔하면 고객이 Duluin에서 ${store} 카탈로그 페이지를 바로 열 수 있습니다.`,
    officialLinkLabel: '공식 매장 링크:',
    downloadingBtn: '다운로드 중...',
    downloadBarcodeBtn: '매장 바코드 다운로드',
    qrLoadError: 'QR 이미지를 불러오지 못했습니다',
  },
  ja: {
    chooseAnotherStore: '別の店舗を選ぶ',
    officialStoreFallback: 'Duluin 公式ストア',
    subtitleLine: '毎日の買い物を優先レーンでスマートに',
    welcomePrefix: 'ようこそ',
    welcomeFallback: '毎日の買い物を優先レーンでスマートに',
    heroDesc: '店舗カタログから日用品を直接選び、カートに入れて長い行列に並ばずスピーディーにご注文いただけます。',
    shopBtnTitle: 'お買い物開始 · お客様',
    shopBtnSub: 'カタログ閲覧・商品注文',
    staffBtnTitle: 'スタッフ / 店舗メニュー',
    staffBtnSub: 'カタログ · 注文 · オーナー',
    barcodeBtnTitle: '店舗バーコードリンク',
    barcodeBtnSub: 'お客様がこの店舗カタログをすぐ開けるQRコードを共有・印刷します',
    branchPrefix: '支店',
    freeAppTag: 'お客様＆店舗向け無料アプリ',
    downloadAppBtn: 'アプリを入手',
    activeOrdersTitle: (store) => `${store}での進行中のご注文`,
    barcodeModalSub: '店舗カタログへ直接アクセス',
    closeLabel: '閉じる',
    barcodeScanHint: (store) => `このQRコードをスキャンすると、お客様がDuluinで${store}のカタログを直接開けます。`,
    officialLinkLabel: '公式店舗リンク:',
    downloadingBtn: 'ダウンロード中...',
    downloadBarcodeBtn: '店舗QRをダウンロード',
    qrLoadError: 'QR画像の読み込みに失敗しました',
  },
  ar: {
    chooseAnotherStore: 'اختر متجرًا آخر',
    officialStoreFallback: 'متجر Duluin الرسمي',
    subtitleLine: 'مسار الأولوية لتسوقك اليومي',
    welcomePrefix: 'مرحبًا بك في',
    welcomeFallback: 'مسار الأولوية لتسوقك اليومي',
    heroDesc: 'اختر احتياجاتك اليومية مباشرة من كتالوج المتجر، وأضفها إلى السلة، وأتمم طلبك بسرعة دون طوابير طويلة.',
    shopBtnTitle: 'ابدأ التسوق · المستهلك',
    shopBtnSub: 'تصفح الكتالوج واطلب المنتجات',
    staffBtnTitle: 'قائمة الموظفين / المتجر',
    staffBtnSub: 'الكتالوج · الطلبات · المالك',
    barcodeBtnTitle: 'رابط باركود المتجر',
    barcodeBtnSub: 'شارك رمز QR أو اطبعه ليدخل العملاء مباشرة إلى كتالوج هذا المتجر',
    branchPrefix: 'فرع',
    freeAppTag: 'تطبيق مجاني للمستهلك والمتجر',
    downloadAppBtn: 'تحميل التطبيق',
    activeOrdersTitle: (store) => `طلباتك النشطة في ${store}`,
    barcodeModalSub: 'وصول مباشر إلى كتالوج المتجر',
    closeLabel: 'إغلاق',
    barcodeScanHint: (store) => `امسح رمز QR هذا ليفتح العملاء صفحة كتالوج ${store} على Duluin مباشرة.`,
    officialLinkLabel: 'الرابط الرسمي للمتجر:',
    downloadingBtn: 'جارٍ التنزيل...',
    downloadBarcodeBtn: 'تحميل باركود المتجر',
    qrLoadError: 'فشل تحميل صورة QR',
  },
  zh: {
    chooseAnotherStore: '选择其他门店',
    officialStoreFallback: 'Duluin 官方认证门店',
    subtitleLine: '您的日常优先购物通道',
    welcomePrefix: '欢迎光临',
    welcomeFallback: '您的日常优先购物通道',
    heroDesc: '直接从门店商品目录挑选日常所需，加入购物车并快速完成下单，告别漫长排队等待。',
    shopBtnTitle: '开始购物 · 顾客端',
    shopBtnSub: '浏览目录并下单商品',
    staffBtnTitle: '员工 / 门店管理菜单',
    staffBtnSub: '商品目录 · 订单处理 · 店主',
    barcodeBtnTitle: '门店二维码链接',
    barcodeBtnSub: '分享或打印门店二维码，顾客扫码直达本店商品目录',
    branchPrefix: '分店',
    freeAppTag: '顾客与门店免费应用',
    downloadAppBtn: '下载应用',
    activeOrdersTitle: (store) => `您在 ${store} 的进行中订单`,
    barcodeModalSub: '扫码直达门店商品目录',
    closeLabel: '关闭',
    barcodeScanHint: (store) => `扫描此二维码，顾客即可在 Duluin 上直接打开 ${store} 的商品目录页面。`,
    officialLinkLabel: '门店官方链接：',
    downloadingBtn: '正在下载...',
    downloadBarcodeBtn: '下载门店二维码',
    qrLoadError: '无法加载二维码图片',
  },
  pt: {
    chooseAnotherStore: 'Escolher Outra Loja',
    officialStoreFallback: 'Loja Oficial Duluin',
    subtitleLine: 'A sua via prioritária de compras diárias',
    welcomePrefix: 'Bem-vindo à',
    welcomeFallback: 'A sua via prioritária de compras diárias',
    heroDesc: 'Escolha os produtos diários diretamente no catálogo da loja, adicione ao carrinho e conclua o pedido rapidamente sem longas filas.',
    shopBtnTitle: 'Começar a Comprar · Consumidor',
    shopBtnSub: 'Ver Catálogo e Encomendar',
    staffBtnTitle: 'Menu Equipa / Loja',
    staffBtnSub: 'Catálogo · Pedidos · Proprietário',
    barcodeBtnTitle: 'Link Código QR da Loja',
    barcodeBtnSub: 'Partilhe ou imprima o QR da loja para os clientes abrirem este catálogo diretamente',
    branchPrefix: 'Filial',
    freeAppTag: 'App Grátis para Consumidor e Loja',
    downloadAppBtn: 'Transferir App',
    activeOrdersTitle: (store) => `Os Seus Pedidos Ativos em ${store}`,
    barcodeModalSub: 'Acesso direto ao catálogo da loja',
    closeLabel: 'Fechar',
    barcodeScanHint: (store) => `Leia este código QR para que os clientes abram diretamente o catálogo de ${store} no Duluin.`,
    officialLinkLabel: 'Link Oficial da Loja:',
    downloadingBtn: 'A transferir...',
    downloadBarcodeBtn: 'Transferir Código QR',
    qrLoadError: 'Falha ao carregar imagem QR',
  },
  ms: {
    chooseAnotherStore: 'Pilih Kedai Lain',
    officialStoreFallback: 'Kedai Rasmi Duluin',
    subtitleLine: 'Laluan keutamaan belanja harian anda',
    welcomePrefix: 'Selamat Datang ke',
    welcomeFallback: 'Laluan keutamaan belanja harian anda',
    heroDesc: 'Pilih keperluan harian anda terus daripada katalog kedai, masukkan ke troli, dan selesaikan pesanan dengan pantas tanpa beratur panjang.',
    shopBtnTitle: 'Mula Membeli · Pelanggan',
    shopBtnSub: 'Lihat Katalog & Pesan Produk',
    staffBtnTitle: 'Menu Kakitangan / Kedai',
    staffBtnSub: 'Katalog · Pesanan · Pemilik',
    barcodeBtnTitle: 'Pautan Kod Bar Kedai',
    barcodeBtnSub: 'Kongsi atau cetak QR kedai supaya pelanggan terus masuk ke katalog kedai ini',
    branchPrefix: 'Cawangan',
    freeAppTag: 'Aplikasi Pelanggan & Kedai Percuma',
    downloadAppBtn: 'Muat Turun Aplikasi',
    activeOrdersTitle: (store) => `Pesanan Aktif Anda di ${store}`,
    barcodeModalSub: 'Akses terus katalog kedai',
    closeLabel: 'Tutup',
    barcodeScanHint: (store) => `Imbas kod QR ini supaya pelanggan terus membuka halaman katalog ${store} di Duluin.`,
    officialLinkLabel: 'Pautan Rasmi Kedai:',
    downloadingBtn: 'Memuat turun...',
    downloadBarcodeBtn: 'Muat Turun Kod Bar Kedai',
    qrLoadError: 'Gagal memuatkan imej QR',
  },
};

export const LandingView: React.FC<LandingViewProps> = ({
  selectedStore,
  homeAds,
  isBarcodeConsumerMode = false,
  sessionId,
  whatsappNumber,
  onSelectConsumer,
  onSelectStaff,
  onBackToStoreSelector,
}) => {
  const { language, t, tr } = useI18n();
  const copy = LANDING_COPY[language] || LANDING_COPY.en;

  const [blockedWarning, setBlockedWarning] = useState('');
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'shop' | 'info'>('shop');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloadingQr, setDownloadingQr] = useState(false);

  const isStoreReady = Boolean(selectedStore && selectedStore.isActive);
  const storeBrowserUrl = useMemo(
    () => buildStoreQrUrl(selectedStore?.id, selectedStore?.name),
    [selectedStore?.id, selectedStore?.name]
  );

  useEffect(() => {
    if (!barcodeModalOpen || !storeBrowserUrl) return;
    let cancelled = false;
    setQrDataUrl('');
    QRCode.toDataURL(storeBrowserUrl, {
      errorCorrectionLevel: 'M',
      width: 512,
      margin: 2,
      color: {
        dark: '#1E293B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [barcodeModalOpen, storeBrowserUrl]);

  const handleDownloadBarcode = async () => {
    if (!qrDataUrl || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 680;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(0, 0, canvas.width, 132);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Duluin', canvas.width / 2, 56);

      ctx.fillStyle = '#0369A1';
      ctx.font = '600 22px sans-serif';
      ctx.fillText(selectedStore?.name || copy.officialStoreFallback, canvas.width / 2, 98);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(copy.qrLoadError));
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, 100, 176, 480, 480);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(copy.barcodeBtnTitle, canvas.width / 2, 706);

      ctx.fillStyle = '#475569';
      ctx.font = '18px sans-serif';
      ctx.fillText(copy.subtitleLine, canvas.width / 2, 746);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = (selectedStore?.name || 'store')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.download = `duluin-barcode-${slug || 'store'}.png`;
      link.href = pngUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleConsumerClick = () => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isActive) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectConsumer();
  };

  const handleStaffClick = () => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isActive) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectStaff();
  };

  const hasBottomBanners = homeAds.banners.length > 0;
  const localizedCategoryLabel = selectedStore?.businessCategory
    ? localizeBusinessCategoryName(selectedStore.businessCategory, language)
    : copy.officialStoreFallback;

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12 pt-3 sm:pt-6 lg:pt-8 pb-8 sm:pb-16 space-y-3 sm:space-y-5 overflow-x-clip">
      <div className="flex items-center justify-between gap-2">
        {onBackToStoreSelector ? (
          <button
            type="button"
            onClick={onBackToStoreSelector}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{copy.chooseAnotherStore}</span>
          </button>
        ) : (
          <div />
        )}

        {/* Mobile Tab Switcher: Belanja vs Info Toko */}
        <div className="lg:hidden inline-flex rounded-full bg-white border border-sky-200 p-0.5 shadow-xs">
          <button
            type="button"
            onClick={() => setMobileTab('shop')}
            className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
              mobileTab === 'shop' ? 'bg-[#0284C7] text-white' : 'text-slate-600'
            }`}
          >
            Belanja
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('info')}
            className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
              mobileTab === 'info' ? 'bg-[#0284C7] text-white' : 'text-slate-600'
            }`}
          >
            Info Toko
          </button>
        </div>
      </div>

      {/* MAIN HERO SECTION */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-7 items-stretch">
        <div className={`lg:col-span-7 animate-pastel-enter stagger-1 ${mobileTab === 'info' ? 'hidden lg:block' : 'block'}`}>
          <div className="h-full rounded-3xl bg-white/95 backdrop-blur-xs border border-sky-200/80 p-4 sm:p-7 lg:p-8 shadow-[0_18px_45px_rgba(148,163,184,0.2)] flex flex-col justify-between">
            <div>
              {/* Brand & Store Lockup */}
              <div className="flex items-center gap-3 mb-3 sm:mb-4">
                <DuluinLogoMark className="w-11 h-11 sm:w-14 sm:h-14 shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                    {selectedStore?.name || 'Duluin'}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#475569] leading-snug">
                    Duluin · {copy.subtitleLine}
                  </p>
                </div>
              </div>

              {/* Headline */}
              <h1
                className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-black leading-[1.15] tracking-tight text-[#1E293B] mb-2"
                style={{ textWrap: 'balance' }}
              >
                {selectedStore?.name ? (
                  <>
                    {copy.welcomePrefix}{' '}
                    <span className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#0D9488] bg-clip-text text-transparent">
                      {selectedStore.name}
                    </span>
                  </>
                ) : (
                  copy.welcomeFallback
                )}
              </h1>

              <p className="text-xs sm:text-sm text-[#475569] font-medium leading-snug max-w-2xl mb-3.5 sm:mb-5">
                {copy.heroDesc}
              </p>

              {blockedWarning && (
                <div className="mb-3 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <p>{blockedWarning}</p>
                </div>
              )}

              {/* MAIN ACTION BUTTONS */}
              <div className="space-y-2.5">
                <div className={`grid grid-cols-1 ${isBarcodeConsumerMode ? '' : 'sm:grid-cols-2'} gap-2.5`}>
                  <button
                    type="button"
                    onClick={handleConsumerClick}
                    className={`btn-pastel-spring group w-full flex items-center justify-between gap-3 text-left px-4 py-3.5 sm:py-4 rounded-2xl sm:rounded-3xl border min-h-[70px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/60 ${
                      isStoreReady
                        ? 'btn-pastel-shimmer bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border-sky-300 shadow-[0_12px_28px_rgba(125,211,252,0.34)]'
                        : 'bg-slate-200 border-slate-300 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-xs">
                        <PastelBagHeartIcon className="w-7 h-7" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug text-[#1E293B]">
                          {copy.shopBtnTitle}
                        </span>
                        <span className="block text-xs sm:text-sm mt-0.5 leading-snug text-[#334155] font-medium">
                          {copy.shopBtnSub}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 shrink-0 text-[#0F172A] opacity-85 group-hover:translate-x-1 transition-transform" />
                  </button>

                  {!isBarcodeConsumerMode && (
                    <button
                      type="button"
                      onClick={handleStaffClick}
                      className={`btn-pastel-spring group w-full flex items-center justify-between gap-3 text-left px-5 py-4 sm:py-5 rounded-3xl border min-h-[84px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/45 ${
                        isStoreReady
                          ? 'bg-gradient-to-br from-[#F8FAFC] to-[#E0F2FE]/80 hover:from-[#F0F9FF] hover:to-[#BAE6FD]/55 text-[#1E293B] border-sky-200 shadow-[0_8px_22px_rgba(148,163,184,0.16)]'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-12 h-12 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                          <Lock className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                            {copy.staffBtnTitle}
                          </span>
                          <span className="block text-xs sm:text-sm text-[#475569] mt-0.5 leading-snug">
                            {copy.staffBtnSub}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-[#0284C7] shrink-0 group-hover:translate-x-1 transition-transform" />
                    </button>
                  )}
                </div>

                {/* BARCODE LINK TOKO ENTRY */}
                {!isBarcodeConsumerMode && selectedStore && (
                  <button
                    type="button"
                    onClick={() => setBarcodeModalOpen(true)}
                    className="btn-pastel-spring group w-full flex items-center justify-between gap-3.5 px-5 py-3.5 rounded-2xl border bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/90 hover:to-[#FDE68A]/80 border-amber-200 text-[#1E293B] cursor-pointer shadow-[0_6px_16px_rgba(253,230,138,0.25)]"
                  >
                    <div className="flex items-center gap-3 text-left min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#FDE68A] text-[#92400E] flex items-center justify-center shrink-0">
                        <QrCode className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                          {copy.barcodeBtnTitle}
                        </span>
                        <span className="block text-xs text-[#475569] leading-snug break-words">
                          {copy.barcodeBtnSub}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#B45309] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Store Information Showcase */}
        <div className={`lg:col-span-5 lg:flex animate-pastel-enter stagger-3 ${mobileTab === 'info' ? 'flex' : 'hidden'}`}>
          <div className="w-full rounded-3xl bg-white/94 backdrop-blur-md p-4 sm:p-6 shadow-[0_18px_45px_rgba(15,23,42,0.09)] border border-slate-200/90 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#059669] p-6 text-white space-y-2 shadow-sm">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-50">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{localizedCategoryLabel}</span>
                </p>
                <h2 className="font-display text-2xl font-extrabold leading-snug">
                  {selectedStore?.name || 'Duluin'}
                </h2>
                <p className="text-xs sm:text-sm text-sky-50/90 font-medium">
                  {copy.subtitleLine}
                </p>
              </div>

              <div className="space-y-2.5 text-xs sm:text-sm text-[#334155]">
                {selectedStore?.address && (
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80">
                    <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                    <span>{selectedStore.address}</span>
                  </div>
                )}

                {(selectedStore?.city || selectedStore?.province) && (
                  <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80">
                    <Building2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span className="font-semibold">
                      {[selectedStore.city, selectedStore.province].filter(Boolean).join(', ')}
                    </span>
                  </div>
                )}

                {selectedStore?.isBranch && selectedStore.branchLabel && (
                  <p className="text-xs font-bold text-amber-800 px-1">
                    {copy.branchPrefix} · {selectedStore.branchLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-sky-100 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#475569]">
                {copy.freeAppTag}
              </span>
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{copy.downloadAppBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE CONSUMER ORDER TRACKER FOR THIS STORE */}
      {selectedStore && (
        <div className="space-y-3">
          <NotificationPermissionBanner
            role="consumer"
            storeId={selectedStore.id}
            phone={whatsappNumber}
            compact
          />
          <ConsumerOrderTrackerSection
            storeId={selectedStore.id}
            storeName={selectedStore.name}
            sessionId={sessionId}
            whatsappNumber={whatsappNumber}
            title={copy.activeOrdersTitle(selectedStore.name)}
          />
        </div>
      )}

      {/* TARGETED BANNER IMAGE ADS */}
      {hasBottomBanners && <HomeAdBannerBar banners={homeAds.banners} storeId={selectedStore?.id} />}

      {/* BARCODE LINK TOKO MODAL */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="barcode-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBarcodeModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)]">
            <div className="sticky top-0 z-10 px-5 sm:px-6 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200/70 text-[#1E293B] flex items-center justify-between gap-3">
              <div>
                <h2 id="barcode-modal-title" className="font-display text-lg sm:text-xl font-extrabold">
                  {copy.barcodeBtnTitle}
                </h2>
                <p className="text-xs font-semibold text-[#0369A1]">
                  {selectedStore?.name || 'Duluin'} · {copy.barcodeModalSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeModalOpen(false)}
                aria-label={copy.closeLabel}
                className="w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 text-center">
              <div className="mx-auto w-48 h-48 sm:w-56 sm:h-56 rounded-2xl border border-sky-200 bg-white p-3 flex items-center justify-center shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={copy.barcodeBtnTitle}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300" />
                )}
              </div>

              <p className="text-xs text-[#475569] leading-relaxed">
                {copy.barcodeScanHint(selectedStore?.name || 'Duluin')}
              </p>

              <div className="bg-[#F0F9FF] rounded-2xl border border-sky-200 px-3.5 py-2.5 text-left space-y-1">
                <p className="text-[11px] font-medium text-[#475569]">{copy.officialLinkLabel}</p>
                <p className="font-mono text-xs text-[#0369A1] break-all select-all">
                  {storeBrowserUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!qrDataUrl || downloadingQr}
                  onClick={handleDownloadBarcode}
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 shrink-0 text-[#0284C7]" />
                  <span>{downloadingQr ? copy.downloadingBtn : copy.downloadBarcodeBtn}</span>
                </button>

                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(125,211,252,0.28)]"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{copy.downloadAppBtn}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
