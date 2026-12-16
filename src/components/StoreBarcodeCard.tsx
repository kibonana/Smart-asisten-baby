import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Info,
  Loader2,
  Printer,
  QrCode,
  X,
} from 'lucide-react';
import { buildStoreCatalogQrUrl, slugifyStoreName } from '../config/appUrl';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { isCapacitorNativePlatform } from '../services/permissionsService';
import type { StorePublicInfo } from '../types';

interface StoreBarcodeCardProps {
  store: StorePublicInfo;
  onNotice?: (notice: { type: 'ok' | 'err'; text: string }) => void;
}

interface BarcodeCardCopy {
  title: string;
  subtitle: (storeName: string) => string;
  aboveBarcodeCaption: (storeName: string) => string;
  infoBtnAria: string;
  infoTitle: string;
  infoBody: (storeName: string) => string;
  infoCloseBtn: string;
  catalogLinkLabel: string;
  copyLinkBtn: string;
  copiedBtn: string;
  printBtn: string;
  printingBtn: string;
  downloadBtn: string;
  downloadingBtn: string;
  posterScanTitle: string;
  posterScanSub: (storeName: string) => string;
  posterFooter: string;
  qrLoading: string;
  qrError: string;
  msgCopied: string;
  msgCopyErr: string;
  msgPrintOpened: (storeName: string) => string;
  msgPrintRestricted: string;
  msgDownloadOk: (filename: string) => string;
  msgDownloadShareOk: (filename: string) => string;
  msgDownloadWebViewHint: (filename: string) => string;
  msgDownloadErr: string;
  webviewLongPressHint: string;
}

const BARCODE_CARD_COPY: Record<AppLanguage, BarcodeCardCopy> = {
  id: {
    title: 'Barcode Katalog Toko',
    subtitle: (storeName) => `QR unik khusus ${storeName} · Langsung ke menu katalog`,
    aboveBarcodeCaption: (storeName) =>
      `Scan barcode untuk langsung masuk ke menu katalog ${storeName}`,
    infoBtnAria: 'Informasi cara kerja barcode toko',
    infoTitle: 'Cara Kerja Barcode Toko',
    infoBody: (storeName) =>
      `Barcode toko ini dapat di-scan konsumen memakai kamera HP atau pemindai QR, lalu otomatis langsung masuk ke halaman menu katalog ${storeName} melalui browser WebView yang sudah disertakan di aplikasi Duluin (tetap kompatibel dibuka lewat browser web biasa).`,
    infoCloseBtn: 'Tutup Info',
    catalogLinkLabel: 'Link Katalog Khusus Toko:',
    copyLinkBtn: 'Salin Link',
    copiedBtn: 'Tersalin',
    printBtn: 'Cetak Barcode',
    printingBtn: 'Menyiapkan Cetak...',
    downloadBtn: 'Download Barcode',
    downloadingBtn: 'Mengunduh...',
    posterScanTitle: 'SCAN UNTUK BELANJA',
    posterScanSub: (storeName) => `Langsung masuk menu katalog ${storeName}`,
    posterFooter: 'Duluin · Jalur Prioritas Belanja Tanpa Antre',
    qrLoading: 'Menyiapkan barcode unik toko...',
    qrError: 'Gagal membuat gambar barcode toko. Silakan muat ulang.',
    msgCopied: 'Link katalog toko berhasil disalin.',
    msgCopyErr: 'Gagal menyalin link di perangkat ini.',
    msgPrintOpened: (storeName) => `Jendela cetak barcode ${storeName} telah dibuka.`,
    msgPrintRestricted:
      'Browser WebView perangkat membatasi cetak langsung. Silakan klik Download Barcode lalu cetak gambar dari galeri atau aplikasi printer.',
    msgDownloadOk: (filename) => `Barcode toko berhasil diunduh (${filename}).`,
    msgDownloadShareOk: (filename) => `Gambar barcode (${filename}) siap disimpan atau dibagikan.`,
    msgDownloadWebViewHint: (filename) =>
      `Unduhan (${filename}) dikirim. Jika WebView membatasi unduhan otomatis, tekan lama pada gambar barcode di atas lalu pilih Simpan Gambar.`,
    msgDownloadErr: 'Gagal mengunduh gambar barcode toko. Coba tekan lama gambar barcode untuk menyimpan.',
    webviewLongPressHint: 'Tips: Di WebView HP, Anda juga bisa tekan lama gambar barcode untuk menyimpannya.',
  },
  en: {
    title: 'Store Catalog Barcode',
    subtitle: (storeName) => `Unique QR for ${storeName} · Opens catalog directly`,
    aboveBarcodeCaption: (storeName) =>
      `Scan barcode to open ${storeName} catalog menu directly`,
    infoBtnAria: 'How the store barcode works',
    infoTitle: 'About Store Barcode',
    infoBody: (storeName) =>
      `Consumers can scan this store barcode with their phone camera or QR scanner to jump straight into ${storeName}'s catalog menu inside the built-in Duluin WebView browser (also compatible with any standard web browser).`,
    infoCloseBtn: 'Close Info',
    catalogLinkLabel: 'Unique Store Catalog Link:',
    copyLinkBtn: 'Copy Link',
    copiedBtn: 'Copied',
    printBtn: 'Print Barcode',
    printingBtn: 'Preparing Print...',
    downloadBtn: 'Download Barcode',
    downloadingBtn: 'Downloading...',
    posterScanTitle: 'SCAN TO SHOP',
    posterScanSub: (storeName) => `Open ${storeName} catalog directly`,
    posterFooter: 'Duluin · Skip-the-Line Priority Shopping',
    qrLoading: 'Generating unique store barcode...',
    qrError: 'Failed to generate store barcode image.',
    msgCopied: 'Store catalog link copied.',
    msgCopyErr: 'Could not copy link on this device.',
    msgPrintOpened: (storeName) => `Print dialog opened for ${storeName} barcode.`,
    msgPrintRestricted:
      'This WebView restricts direct printing. Please tap Download Barcode and print the saved image from your gallery or printer app.',
    msgDownloadOk: (filename) => `Store barcode downloaded (${filename}).`,
    msgDownloadShareOk: (filename) => `Barcode image (${filename}) is ready to save or share.`,
    msgDownloadWebViewHint: (filename) =>
      `Download (${filename}) requested. If your WebView blocks direct downloads, press and hold the barcode image above to save it.`,
    msgDownloadErr: 'Failed to download barcode image. Try pressing and holding the image to save.',
    webviewLongPressHint: 'Tip: Inside mobile WebViews, you can also press and hold the barcode image to save it.',
  },
  de: {
    title: 'Shop-Katalog-Barcode',
    subtitle: (storeName) => `Eindeutiger QR-Code für ${storeName} · Direkt zum Katalog`,
    aboveBarcodeCaption: (storeName) =>
      `Barcode scannen, um direkt das Katalogmenü von ${storeName} zu öffnen`,
    infoBtnAria: 'Informationen zum Shop-Barcode',
    infoTitle: 'So funktioniert der Shop-Barcode',
    infoBody: (storeName) =>
      `Kunden können diesen Shop-Barcode scannen und gelangen direkt in das Katalogmenü von ${storeName} im integrierten Duluin-WebView-Browser (auch im normalen Webbrowser kompatibel).`,
    infoCloseBtn: 'Schließen',
    catalogLinkLabel: 'Direkter Shop-Kataloglink:',
    copyLinkBtn: 'Link kopieren',
    copiedBtn: 'Kopiert',
    printBtn: 'Barcode drucken',
    printingBtn: 'Druck wird vorbereitet...',
    downloadBtn: 'Barcode herunterladen',
    downloadingBtn: 'Wird heruntergeladen...',
    posterScanTitle: 'ZUM EINKAUFEN SCANNEN',
    posterScanSub: (storeName) => `Direkt zum Katalog von ${storeName}`,
    posterFooter: 'Duluin · Prioritätseinkauf ohne Wartezeit',
    qrLoading: 'Shop-Barcode wird erstellt...',
    qrError: 'Barcode-Bild konnte nicht erstellt werden.',
    msgCopied: 'Shop-Kataloglink kopiert.',
    msgCopyErr: 'Link konnte auf diesem Gerät nicht kopiert werden.',
    msgPrintOpened: (storeName) => `Druckansicht für ${storeName}-Barcode geöffnet.`,
    msgPrintRestricted:
      'Direktdruck wird in dieser WebView eingeschränkt. Bitte laden Sie den Barcode herunter und drucken Sie ihn aus der Galerie.',
    msgDownloadOk: (filename) => `Shop-Barcode heruntergeladen (${filename}).`,
    msgDownloadShareOk: (filename) => `Barcode-Bild (${filename}) bereit zum Speichern.`,
    msgDownloadWebViewHint: (filename) =>
      `Download (${filename}) gestartet. Falls die WebView Downloads blockiert, halten Sie das Barcode-Bild gedrückt zum Speichern.`,
    msgDownloadErr: 'Barcode konnte nicht heruntergeladen werden.',
    webviewLongPressHint: 'Tipp: Halten Sie das Barcode-Bild in einer WebView gedrückt, um es zu speichern.',
  },
  vi: {
    title: 'Mã QR Danh Mục Cửa Hàng',
    subtitle: (storeName) => `Mã QR riêng của ${storeName} · Mở thẳng danh mục`,
    aboveBarcodeCaption: (storeName) =>
      `Quét mã để vào thẳng danh mục sản phẩm của ${storeName}`,
    infoBtnAria: 'Thông tin về mã QR cửa hàng',
    infoTitle: 'Cách hoạt động của Mã QR Cửa Hàng',
    infoBody: (storeName) =>
      `Khách hàng quét mã này sẽ mở trực tiếp trang danh mục của ${storeName} thông qua trình duyệt WebView tích hợp sẵn trong ứng dụng Duluin (vẫn tương thích với trình duyệt web thông thường).`,
    infoCloseBtn: 'Đóng thông tin',
    catalogLinkLabel: 'Liên kết danh mục riêng:',
    copyLinkBtn: 'Sao chép link',
    copiedBtn: 'Đã sao chép',
    printBtn: 'In Mã QR',
    printingBtn: 'Đang chuẩn bị in...',
    downloadBtn: 'Tải Mã QR',
    downloadingBtn: 'Đang tải xuống...',
    posterScanTitle: 'QUÉT ĐỂ MUA HÀNG',
    posterScanSub: (storeName) => `Mở thẳng danh mục ${storeName}`,
    posterFooter: 'Duluin · Mua sắm ưu tiên không cần xếp hàng',
    qrLoading: 'Đang tạo mã QR cửa hàng...',
    qrError: 'Không thể tạo ảnh mã QR cửa hàng.',
    msgCopied: 'Đã sao chép liên kết danh mục cửa hàng.',
    msgCopyErr: 'Không thể sao chép trên thiết bị này.',
    msgPrintOpened: (storeName) => `Đã mở hộp thoại in mã QR ${storeName}.`,
    msgPrintRestricted:
      'WebView hạn chế in trực tiếp. Vui lòng nhấn Tải Mã QR rồi in ảnh từ thư viện hoặc ứng dụng máy in.',
    msgDownloadOk: (filename) => `Đã tải mã QR cửa hàng (${filename}).`,
    msgDownloadShareOk: (filename) => `Ảnh mã QR (${filename}) sẵn sàng để lưu hoặc chia sẻ.`,
    msgDownloadWebViewHint: (filename) =>
      `Đã yêu cầu tải (${filename}). Nếu WebView chặn tải trực tiếp, hãy nhấn giữ ảnh mã QR phía trên để lưu.`,
    msgDownloadErr: 'Không thể tải ảnh mã QR. Hãy nhấn giữ ảnh để lưu.',
    webviewLongPressHint: 'Mẹo: Trong WebView, bạn có thể nhấn giữ ảnh mã QR để lưu vào máy.',
  },
  tl: {
    title: 'Barcode ng Katalogo ng Tindahan',
    subtitle: (storeName) => `Natatanging QR para sa ${storeName} · Diretso sa katalogo`,
    aboveBarcodeCaption: (storeName) =>
      `I-scan ang barcode upang direktang pumasok sa katalogo ng ${storeName}`,
    infoBtnAria: 'Impormasyon tungkol sa barcode ng tindahan',
    infoTitle: 'Paano Gumagana ang Barcode ng Tindahan',
    infoBody: (storeName) =>
      `Maaaring i-scan ng mamimili ang barcode na ito upang direktang mabuksan ang menu ng katalogo ng ${storeName} gamit ang built-in WebView browser ng Duluin (gumagana rin sa karaniwang web browser).`,
    infoCloseBtn: 'Isara',
    catalogLinkLabel: 'Natatanging Link ng Katalogo:',
    copyLinkBtn: 'Kopyahin ang Link',
    copiedBtn: 'Nakopya',
    printBtn: 'I-print ang Barcode',
    printingBtn: 'Inihahanda ang Print...',
    downloadBtn: 'I-download ang Barcode',
    downloadingBtn: 'Nagda-download...',
    posterScanTitle: 'I-SCAN UPANG MAMILI',
    posterScanSub: (storeName) => `Diretso sa katalogo ng ${storeName}`,
    posterFooter: 'Duluin · Mabilis na Pamimili Nang Walang Pila',
    qrLoading: 'Ginagawa ang barcode ng tindahan...',
    qrError: 'Nabigong gawin ang larawan ng barcode.',
    msgCopied: 'Nakopya ang link ng katalogo ng tindahan.',
    msgCopyErr: 'Hindi makopya ang link sa device na ito.',
    msgPrintOpened: (storeName) => `Binuksan ang print para sa barcode ng ${storeName}.`,
    msgPrintRestricted:
      'Nililimitahan ng WebView ang direktang pag-print. Pindutin ang I-download ang Barcode at i-print mula sa gallery.',
    msgDownloadOk: (filename) => `Na-download ang barcode (${filename}).`,
    msgDownloadShareOk: (filename) => `Handa nang i-save o i-share ang barcode (${filename}).`,
    msgDownloadWebViewHint: (filename) =>
      `Ipinadala ang download (${filename}). Kung hinaharangan ng WebView, pindutin nang matagal ang larawan upang i-save.`,
    msgDownloadErr: 'Nabigong i-download ang barcode.',
    webviewLongPressHint: 'Tip: Pindutin nang matagal ang larawan ng barcode upang mai-save sa WebView.',
  },
  ko: {
    title: '매장 카탈로그 바코드',
    subtitle: (storeName) => `${storeName} 전용 QR · 카탈로그 바로 열기`,
    aboveBarcodeCaption: (storeName) =>
      `바코드를 스캔하면 ${storeName} 카탈로그 메뉴로 바로 이동합니다`,
    infoBtnAria: '매장 바코드 안내',
    infoTitle: '매장 바코드 사용 안내',
    infoBody: (storeName) =>
      `고객이 이 매장 바코드를 스캔하면 Duluin 앱 내장 WebView 브라우저를 통해 ${storeName} 카탈로그 메뉴가 즉시 열립니다 (일반 웹 브라우저에서도 호환됩니다).`,
    infoCloseBtn: '닫기',
    catalogLinkLabel: '매장 전용 카탈로그 링크:',
    copyLinkBtn: '링크 복사',
    copiedBtn: '복사됨',
    printBtn: '바코드 인쇄',
    printingBtn: '인쇄 준비 중...',
    downloadBtn: '바코드 다운로드',
    downloadingBtn: '다운로드 중...',
    posterScanTitle: '스캔하여 바로 주문',
    posterScanSub: (storeName) => `${storeName} 카탈로그 바로 열기`,
    posterFooter: 'Duluin · 줄 서지 않는 빠른 쇼핑',
    qrLoading: '매장 전용 바코드 생성 중...',
    qrError: '바코드 이미지를 생성하지 못했습니다.',
    msgCopied: '매장 카탈로그 링크가 복사되었습니다.',
    msgCopyErr: '이 기기에서 링크를 복사할 수 없습니다.',
    msgPrintOpened: (storeName) => `${storeName} 바코드 인쇄 창이 열렸습니다.`,
    msgPrintRestricted:
      '현재 WebView에서는 직접 인쇄가 제한됩니다. 바코드를 다운로드한 뒤 갤러리나 프린터 앱에서 인쇄하세요.',
    msgDownloadOk: (filename) => `매장 바코드가 다운로드되었습니다 (${filename}).`,
    msgDownloadShareOk: (filename) => `바코드 이미지(${filename})를 저장하거나 공유할 수 있습니다.`,
    msgDownloadWebViewHint: (filename) =>
      `다운로드(${filename})를 요청했습니다. WebView에서 차단되는 경우 위 바코드 이미지를 길게 눌러 저장하세요.`,
    msgDownloadErr: '바코드 다운로드에 실패했습니다.',
    webviewLongPressHint: '팁: 모바일 WebView에서는 바코드 이미지를 길게 눌러 저장할 수도 있습니다.',
  },
  ja: {
    title: '店舗カタログバーコード',
    subtitle: (storeName) => `${storeName} 専用QR · カタログへ直行`,
    aboveBarcodeCaption: (storeName) =>
      `バーコードをスキャンして ${storeName} のカタログメニューを直接開く`,
    infoBtnAria: '店舗バーコードの説明',
    infoTitle: '店舗バーコードについて',
    infoBody: (storeName) =>
      `お客様がこの店舗バーコードをスキャンすると、Duluinアプリ内蔵のWebViewブラウザから直接 ${storeName} のカタログメニューが開きます（通常のWebブラウザにも対応）。`,
    infoCloseBtn: '閉じる',
    catalogLinkLabel: '店舗専用カタログURL：',
    copyLinkBtn: 'リンクをコピー',
    copiedBtn: 'コピー済み',
    printBtn: 'バーコードを印刷',
    printingBtn: '印刷を準備中...',
    downloadBtn: 'バーコードを保存',
    downloadingBtn: '保存中...',
    posterScanTitle: 'スキャンしてお買い物',
    posterScanSub: (storeName) => `${storeName} カタログへ直行`,
    posterFooter: 'Duluin · 並ばず優先ショッピング',
    qrLoading: '店舗専用バーコードを生成中...',
    qrError: 'バーコード画像の生成に失敗しました。',
    msgCopied: '店舗カタログのURLをコピーしました。',
    msgCopyErr: 'この端末ではコピーできませんでした。',
    msgPrintOpened: (storeName) => `${storeName} のバーコード印刷画面を開きました。`,
    msgPrintRestricted:
      'このWebViewでは直接印刷が制限されています。バーコードを保存してからギャラリーや印刷アプリで印刷してください。',
    msgDownloadOk: (filename) => `店舗バーコードを保存しました（${filename}）。`,
    msgDownloadShareOk: (filename) => `バーコード画像（${filename}）の保存・共有準備ができました。`,
    msgDownloadWebViewHint: (filename) =>
      `ダウンロード（${filename}）を実行しました。WebViewで制限される場合は上の画像を長押しして保存してください。`,
    msgDownloadErr: 'バーコードの保存に失敗しました。',
    webviewLongPressHint: 'ヒント：WebViewではバーコード画像を長押しして保存することもできます。',
  },
  ar: {
    title: 'باركود كتالوج المتجر',
    subtitle: (storeName) => `رمز QR فريد لـ ${storeName} · يفتح الكتالوج مباشرة`,
    aboveBarcodeCaption: (storeName) =>
      `امسح الباركود للدخول مباشرة إلى قائمة كتالوج ${storeName}`,
    infoBtnAria: 'معلومات حول باركود المتجر',
    infoTitle: 'كيف يعمل باركود المتجر',
    infoBody: (storeName) =>
      `يمكن للعملاء مسح باركود المتجر بكاميرا الهاتف للانتقال مباشرة إلى صفحة كتالوج ${storeName} عبر متصفح WebView المدمج في تطبيق Duluin (ومتوافق أيضًا مع متصفحات الويب العادية).`,
    infoCloseBtn: 'إغلاق',
    catalogLinkLabel: 'رابط كتالوج المتجر:',
    copyLinkBtn: 'نسخ الرابط',
    copiedBtn: 'تم النسخ',
    printBtn: 'طباعة الباركود',
    printingBtn: 'جاري تجهيز الطباعة...',
    downloadBtn: 'تحميل الباركود',
    downloadingBtn: 'جاري التحميل...',
    posterScanTitle: 'امسح للتسوق فورًا',
    posterScanSub: (storeName) => `دخول مباشر لكتالوج ${storeName}`,
    posterFooter: 'Duluin · تسوق أولوية بدون انتظار',
    qrLoading: 'جاري إنشاء باركود المتجر...',
    qrError: 'تعذر إنشاء صورة باركود المتجر.',
    msgCopied: 'تم نسخ رابط كتالوج المتجر.',
    msgCopyErr: 'تعذر النسخ على هذا الجهاز.',
    msgPrintOpened: (storeName) => `تم فتح نافذة طباعة باركود ${storeName}.`,
    msgPrintRestricted:
      'متصفح WebView يقيد الطباعة المباشرة. يرجى تحميل الباركود ثم طباعته من المعرض أو تطبيق الطابعة.',
    msgDownloadOk: (filename) => `تم تحميل باركود المتجر (${filename}).`,
    msgDownloadShareOk: (filename) => `صورة الباركود (${filename}) جاهزة للحفظ أو المشاركة.`,
    msgDownloadWebViewHint: (filename) =>
      `تم طلب التحميل (${filename}). إذا كان WebView يمنع التحميل المباشر، اضغط مطولًا على الصورة أعلاه لحفظها.`,
    msgDownloadErr: 'تعذر تحميل صورة الباركود.',
    webviewLongPressHint: 'نصيحة: داخل WebView يمكنك أيضًا الضغط مطولًا على صورة الباركود لحفظها.',
  },
  zh: {
    title: '门店目录二维码',
    subtitle: (storeName) => `${storeName} 专属二维码 · 直达商品目录`,
    aboveBarcodeCaption: (storeName) => `扫码即可直接进入 ${storeName} 商品目录菜单`,
    infoBtnAria: '门店二维码使用说明',
    infoTitle: '门店二维码说明',
    infoBody: (storeName) =>
      `顾客扫描此门店二维码后，将通过 Duluin 应用内置 WebView 浏览器直接打开 ${storeName} 的商品目录页面（同时兼容普通手机和网页浏览器访问）。`,
    infoCloseBtn: '关闭说明',
    catalogLinkLabel: '门店专属目录链接：',
    copyLinkBtn: '复制链接',
    copiedBtn: '已复制',
    printBtn: '打印二维码',
    printingBtn: '正在准备打印...',
    downloadBtn: '下载二维码',
    downloadingBtn: '正在下载...',
    posterScanTitle: '扫码立即选购',
    posterScanSub: (storeName) => `直达 ${storeName} 商品目录`,
    posterFooter: 'Duluin · 免排队优先购物',
    qrLoading: '正在生成门店专属二维码...',
    qrError: '生成门店二维码图片失败。',
    msgCopied: '门店目录链接已复制。',
    msgCopyErr: '当前设备无法复制链接。',
    msgPrintOpened: (storeName) => `已打开 ${storeName} 二维码打印窗口。`,
    msgPrintRestricted: '当前 WebView 限制直接打印，请先点击下载二维码，再从相册或打印应用打印。',
    msgDownloadOk: (filename) => `门店二维码已下载（${filename}）。`,
    msgDownloadShareOk: (filename) => `二维码图片（${filename}）已准备好保存或分享。`,
    msgDownloadWebViewHint: (filename) =>
      `已触发下载（${filename}）。若 WebView 限制直接下载，请长按上方二维码图片选择保存图片。`,
    msgDownloadErr: '下载二维码失败，请尝试长按图片保存。',
    webviewLongPressHint: '提示：在 WebView 中也可长按二维码图片直接保存到手机相册。',
  },
  pt: {
    title: 'Código de Barras do Catálogo',
    subtitle: (storeName) => `QR exclusivo de ${storeName} · Direto ao catálogo`,
    aboveBarcodeCaption: (storeName) =>
      `Leia o código para abrir diretamente o catálogo de ${storeName}`,
    infoBtnAria: 'Informações sobre o código da loja',
    infoTitle: 'Como funciona o Código da Loja',
    infoBody: (storeName) =>
      `Os clientes podem ler este código para entrar diretamente no menu de catálogo de ${storeName} através do navegador WebView integrado na aplicação Duluin (também compatível com navegadores web normais).`,
    infoCloseBtn: 'Fechar',
    catalogLinkLabel: 'Link Exclusivo do Catálogo:',
    copyLinkBtn: 'Copiar Link',
    copiedBtn: 'Copiado',
    printBtn: 'Imprimir Código',
    printingBtn: 'A preparar impressão...',
    downloadBtn: 'Transferir Código',
    downloadingBtn: 'A transferir...',
    posterScanTitle: 'LEIA PARA COMPRAR',
    posterScanSub: (storeName) => `Acesso direto ao catálogo de ${storeName}`,
    posterFooter: 'Duluin · Compras Prioritárias Sem Filas',
    qrLoading: 'A gerar código exclusivo da loja...',
    qrError: 'Falha ao gerar a imagem do código.',
    msgCopied: 'Link do catálogo da loja copiado.',
    msgCopyErr: 'Não foi possível copiar neste dispositivo.',
    msgPrintOpened: (storeName) => `Janela de impressão aberta para ${storeName}.`,
    msgPrintRestricted:
      'Este WebView restringe a impressão direta. Transfira o código e imprima a partir da galeria.',
    msgDownloadOk: (filename) => `Código da loja transferido (${filename}).`,
    msgDownloadShareOk: (filename) => `Imagem (${filename}) pronta para guardar ou partilhar.`,
    msgDownloadWebViewHint: (filename) =>
      `Transferência (${filename}) iniciada. Se o WebView bloquear, mantenha a imagem premida para guardar.`,
    msgDownloadErr: 'Falha ao transferir o código da loja.',
    webviewLongPressHint: 'Dica: No WebView, mantenha a imagem premida para a guardar.',
  },
  ms: {
    title: 'Kod Bar Katalog Kedai',
    subtitle: (storeName) => `QR unik khusus ${storeName} · Terus ke menu katalog`,
    aboveBarcodeCaption: (storeName) =>
      `Imbas kod bar untuk terus masuk ke menu katalog ${storeName}`,
    infoBtnAria: 'Maklumat cara kod bar kedai berfungsi',
    infoTitle: 'Cara Kod Bar Kedai Berfungsi',
    infoBody: (storeName) =>
      `Kod bar kedai ini boleh diimbas pelanggan dan terus membuka halaman menu katalog ${storeName} melalui pelayar WebView yang terbina dalam aplikasi Duluin (serta serasi dengan pelayar web biasa).`,
    infoCloseBtn: 'Tutup Info',
    catalogLinkLabel: 'Pautan Katalog Khusus Kedai:',
    copyLinkBtn: 'Salin Pautan',
    copiedBtn: 'Disalin',
    printBtn: 'Cetak Kod Bar',
    printingBtn: 'Menyediakan Cetakan...',
    downloadBtn: 'Muat Turun Kod Bar',
    downloadingBtn: 'Memuat turun...',
    posterScanTitle: 'IMBAS UNTUK MEMBELI',
    posterScanSub: (storeName) => `Terus masuk menu katalog ${storeName}`,
    posterFooter: 'Duluin · Belanja Keutamaan Tanpa Beratur',
    qrLoading: 'Menjana kod bar unik kedai...',
    qrError: 'Gagal menjana imej kod bar kedai.',
    msgCopied: 'Pautan katalog kedai berjaya disalin.',
    msgCopyErr: 'Gagal menyalin pautan pada peranti ini.',
    msgPrintOpened: (storeName) => `Tetingkap cetakan kod bar ${storeName} telah dibuka.`,
    msgPrintRestricted:
      'WebView peranti mengehadkan cetakan terus. Sila muat turun kod bar dan cetak daripada galeri atau aplikasi pencetak.',
    msgDownloadOk: (filename) => `Kod bar kedai berjaya dimuat turun (${filename}).`,
    msgDownloadShareOk: (filename) => `Imej kod bar (${filename}) sedia untuk disimpan atau dikongsi.`,
    msgDownloadWebViewHint: (filename) =>
      `Muat turun (${filename}) dihantar. Jika WebView menyekat muat turun terus, tekan lama imej di atas untuk simpan.`,
    msgDownloadErr: 'Gagal memuat turun imej kod bar kedai.',
    webviewLongPressHint: 'Tip: Dalam WebView, anda juga boleh tekan lama imej kod bar untuk menyimpannya.',
  },
};

function isLikelyMobileWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (isCapacitorNativePlatform()) return true;
  const ua = navigator.userAgent || '';
  if (/\bwv\b/i.test(ua)) return true;
  if (/; wv\)/i.test(ua)) return true;
  if (/(iPhone|iPod|iPad).*AppleWebKit(?!.*Safari)/i.test(ua)) return true;
  return false;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedCenterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);
  let y = startY;
  for (const line of lines.slice(0, maxLines)) {
    ctx.fillText(line, centerX, y, maxWidth);
    y += lineHeight;
  }
  return y;
}

async function buildBarcodePosterPngDataUrl(params: {
  qrDataUrl: string;
  storeName: string;
  catalogUrl: string;
  scanTitle: string;
  scanSub: string;
  footerText: string;
}): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft top header band
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 190);
  grad.addColorStop(0, '#E0F2FE');
  grad.addColorStop(0.55, '#ECFDF5');
  grad.addColorStop(1, '#FEF9C3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, 190);

  // Brand + Store Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0369A1';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('DULUIN', canvas.width / 2, 58);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 40px sans-serif';
  drawWrappedCenterText(ctx, params.storeName, canvas.width / 2, 114, 660, 44, 2);

  // Outer QR frame
  drawRoundedRectPath(ctx, 110, 224, 540, 540, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#BAE6FD';
  ctx.stroke();

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('QR load error'));
    img.src = params.qrDataUrl;
  });
  ctx.drawImage(img, 140, 254, 480, 480);

  // Bottom callout
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(params.scanTitle, canvas.width / 2, 822);

  ctx.fillStyle = '#334155';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(params.scanSub, canvas.width / 2, 862, 680);

  ctx.fillStyle = '#0369A1';
  ctx.font = '600 17px monospace';
  const shortUrl =
    params.catalogUrl.length > 58
      ? `${params.catalogUrl.slice(0, 55)}...`
      : params.catalogUrl;
  ctx.fillText(shortUrl, canvas.width / 2, 906, 680);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(params.footerText, canvas.width / 2, 944, 680);

  return canvas.toDataURL('image/png');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export const StoreBarcodeCard: React.FC<StoreBarcodeCardProps> = ({ store, onNotice }) => {
  const { language } = useI18n();
  const copy = BARCODE_CARD_COPY[language] || BARCODE_CARD_COPY.id;

  const storeName = (store.name || '').trim() || `Toko ${store.id}`;
  const catalogUrl = useMemo(
    () => buildStoreCatalogQrUrl({ id: store.id, name: storeName }),
    [store.id, storeName]
  );
  const downloadFileName = useMemo(() => {
    const slug = slugifyStoreName(storeName);
    const titleSlug = slug
      .split('-')
      .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
      .join('-');
    return `Barcode-Toko-${titleSlug || `Store-${store.id}`}.png`;
  }, [store.id, storeName]);

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [posterDataUrl, setPosterDataUrl] = useState('');
  const [generatingQr, setGeneratingQr] = useState(true);
  const [qrFailed, setQrFailed] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<{
    type: 'ok' | 'info' | 'err';
    text: string;
  } | null>(null);

  const inWebView = useMemo(() => isLikelyMobileWebView(), []);

  useEffect(() => {
    let cancelled = false;
    setGeneratingQr(true);
    setQrFailed(false);

    QRCode.toDataURL(catalogUrl, {
      errorCorrectionLevel: 'H',
      width: 560,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then(async (rawQr) => {
        if (cancelled) return;
        setQrDataUrl(rawQr);
        try {
          const poster = await buildBarcodePosterPngDataUrl({
            qrDataUrl: rawQr,
            storeName,
            catalogUrl,
            scanTitle: copy.posterScanTitle,
            scanSub: copy.posterScanSub(storeName),
            footerText: copy.posterFooter,
          });
          if (!cancelled) setPosterDataUrl(poster);
        } catch {
          if (!cancelled) setPosterDataUrl(rawQr);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setPosterDataUrl('');
          setQrFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setGeneratingQr(false);
      });

    return () => {
      cancelled = true;
    };
  }, [catalogUrl, storeName, copy]);

  const pushFeedback = (type: 'ok' | 'info' | 'err', text: string) => {
    setLocalFeedback({ type, text });
    if (onNotice) {
      onNotice({ type: type === 'err' ? 'err' : 'ok', text });
    }
  };

  const handleCopyCatalogLink = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(catalogUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = catalogUrl;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      pushFeedback('ok', copy.msgCopied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushFeedback('err', copy.msgCopyErr);
    }
  };

  const handlePrintBarcode = () => {
    const imgSrc = posterDataUrl || qrDataUrl;
    if (!imgSrc || printing) return;
    setPrinting(true);
    setLocalFeedback(null);

    try {
      // Optional native WebView print bridge hook if host Android/iOS wrapper exposes one
      const w = window as unknown as {
        AndroidBridge?: { printBarcode?: (dataUrl: string, storeName: string) => void };
        DuluinBridge?: { printBarcode?: (dataUrl: string, storeName: string) => void };
      };
      if (typeof w.DuluinBridge?.printBarcode === 'function') {
        w.DuluinBridge.printBarcode(imgSrc, storeName);
        pushFeedback('ok', copy.msgPrintOpened(storeName));
        setPrinting(false);
        return;
      }
      if (typeof w.AndroidBridge?.printBarcode === 'function') {
        w.AndroidBridge.printBarcode(imgSrc, storeName);
        pushFeedback('ok', copy.msgPrintOpened(storeName));
        setPrinting(false);
        return;
      }

      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      const frameWin = iframe.contentWindow;
      if (!doc || !frameWin || typeof frameWin.print !== 'function') {
        try {
          document.body.removeChild(iframe);
        } catch {
          // ignore
        }
        pushFeedback('info', copy.msgPrintRestricted);
        setPrinting(false);
        return;
      }

      const safeTitle = escapeHtmlAttr(`Barcode Toko - ${storeName}`);
      const safeStoreName = escapeHtmlAttr(storeName);

      doc.open();
      doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <style>
      @page { margin: 12mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #fff;
        color: #0f172a;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
      }
      .sheet {
        width: 100%;
        max-width: 420px;
        margin: 0 auto;
        text-align: center;
      }
      .poster {
        width: 100%;
        height: auto;
        display: block;
        border: 1px solid #cbd5e1;
        border-radius: 18px;
      }
    </style>
  </head>
  <body>
    <div class="sheet">
      <img class="poster" src="${imgSrc}" alt="${safeStoreName}" />
    </div>
  </body>
</html>`);
      doc.close();

      let cleaned = false;
      const cleanupIframe = () => {
        if (cleaned) return;
        cleaned = true;
        try {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        } catch {
          // ignore
        }
        setPrinting(false);
      };

      window.setTimeout(() => {
        try {
          frameWin.focus();
          frameWin.print();
          pushFeedback(
            inWebView ? 'info' : 'ok',
            inWebView ? copy.msgPrintRestricted : copy.msgPrintOpened(storeName)
          );
        } catch {
          pushFeedback('info', copy.msgPrintRestricted);
        }
        window.setTimeout(cleanupIframe, 1500);
      }, 250);
    } catch {
      pushFeedback('info', copy.msgPrintRestricted);
      setPrinting(false);
    }
  };

  const handleDownloadBarcode = async () => {
    const imgSrc = posterDataUrl || qrDataUrl;
    if (!imgSrc || downloading) return;
    setDownloading(true);
    setLocalFeedback(null);

    try {
      // Optional native WebView download bridge hook if host Android/iOS wrapper exposes one
      const w = window as unknown as {
        AndroidBridge?: { downloadImage?: (dataUrl: string, fileName: string) => void };
        DuluinBridge?: { downloadBarcode?: (dataUrl: string, fileName: string) => void };
      };
      if (typeof w.DuluinBridge?.downloadBarcode === 'function') {
        w.DuluinBridge.downloadBarcode(imgSrc, downloadFileName);
        pushFeedback('ok', copy.msgDownloadOk(downloadFileName));
        return;
      }
      if (typeof w.AndroidBridge?.downloadImage === 'function') {
        w.AndroidBridge.downloadImage(imgSrc, downloadFileName);
        pushFeedback('ok', copy.msgDownloadOk(downloadFileName));
        return;
      }

      const blob = dataUrlToBlob(imgSrc);

      // In mobile WebViews where <a download> is often blocked, prefer native Share Sheet with File when supported
      if (inWebView && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          const file = new File([blob], downloadFileName, { type: 'image/png' });
          const canShareFiles =
            typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
          if (canShareFiles) {
            await navigator.share({
              title: `${copy.title} · ${storeName}`,
              text: copy.aboveBarcodeCaption(storeName),
              files: [file],
            });
            pushFeedback('ok', copy.msgDownloadShareOk(downloadFileName));
            return;
          }
        } catch (shareErr: unknown) {
          // If user dismissed share sheet, do not treat as fatal error; fall through to standard download
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            return;
          }
        }
      }

      // Standard Blob ObjectURL download (works reliably across desktop & mobile browsers)
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = downloadFileName;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
      }, 4000);

      if (inWebView) {
        pushFeedback('info', copy.msgDownloadWebViewHint(downloadFileName));
      } else {
        pushFeedback('ok', copy.msgDownloadOk(downloadFileName));
      }
    } catch {
      pushFeedback('err', copy.msgDownloadErr);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="rounded-2xl sm:rounded-3xl bg-white border border-sky-200 p-3.5 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
          <QrCode className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-tight truncate">
            {copy.title}
          </h2>
          <p className="text-[11px] text-[#475569] truncate">
            {copy.subtitle(storeName)}
          </p>
        </div>
      </div>

      {/* Caption + (i) Info Button right above the barcode */}
      <div className="rounded-xl bg-[#F0F9FF] border border-sky-200 px-3 py-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] sm:text-xs font-bold text-[#0F172A] leading-snug">
            {copy.aboveBarcodeCaption(storeName)}
          </p>
          <button
            type="button"
            onClick={() => setInfoOpen((prev) => !prev)}
            aria-expanded={infoOpen}
            aria-label={copy.infoBtnAria}
            title={copy.infoBtnAria}
            className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              infoOpen
                ? 'bg-[#0284C7] border-[#0284C7] text-white'
                : 'bg-white border-sky-300 text-[#0284C7] hover:bg-sky-100'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Dismissible Info Popover / Panel when (i) is tapped */}
        {infoOpen && (
          <div
            role="region"
            aria-label={copy.infoTitle}
            className="rounded-xl bg-white border border-sky-300 p-3 shadow-xs space-y-1.5 text-xs text-[#334155]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-extrabold text-[#0369A1] inline-flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.infoTitle}</span>
              </span>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label={copy.infoCloseBtn}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="leading-snug text-[11px]">{copy.infoBody(storeName)}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-[11px] font-extrabold cursor-pointer"
              >
                {copy.infoCloseBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Barcode Preview */}
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[205px] sm:max-w-[235px] rounded-2xl border-2 border-sky-200 bg-white p-2.5 shadow-xs flex flex-col items-center gap-1.5">
          {generatingQr ? (
            <div className="w-40 h-40 rounded-xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center gap-2 text-center px-3">
              <Loader2 className="w-5 h-5 animate-spin text-[#0284C7]" />
              <span className="text-[11px] font-semibold text-slate-500">{copy.qrLoading}</span>
            </div>
          ) : qrFailed || !qrDataUrl ? (
            <div className="w-40 h-40 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-center px-3 text-xs font-semibold text-rose-700">
              {copy.qrError}
            </div>
          ) : (
            <img
              src={posterDataUrl || qrDataUrl}
              alt={`${copy.title} ${storeName}`}
              className="w-44 sm:w-48 h-auto rounded-xl border border-slate-100 select-auto"
            />
          )}
        </div>
        {inWebView && !generatingQr && qrDataUrl && (
          <p className="text-[10px] text-slate-500 text-center mt-1 max-w-sm">
            {copy.webviewLongPressHint}
          </p>
        )}
      </div>

      {/* Store Unique Catalog URL + Copy */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-slate-500">{copy.catalogLinkLabel}</p>
          <p className="font-mono text-[11px] font-semibold text-[#0369A1] truncate">
            {catalogUrl}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyCatalogLink()}
          className="min-h-[34px] px-3 py-1 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 text-[#0F172A] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[#0284C7]" />
          )}
          <span>{copied ? copy.copiedBtn : copy.copyLinkBtn}</span>
        </button>
      </div>

      {/* Action Buttons: Cetak Barcode & Download Barcode */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={generatingQr || !qrDataUrl || printing}
          onClick={handlePrintBarcode}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
        >
          {printing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Printer className="w-4 h-4" />
          )}
          <span>{printing ? copy.printingBtn : copy.printBtn}</span>
        </button>

        <button
          type="button"
          disabled={generatingQr || !qrDataUrl || downloading}
          onClick={() => void handleDownloadBarcode()}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
        >
          {downloading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          <span>{downloading ? copy.downloadingBtn : copy.downloadBtn}</span>
        </button>
      </div>

      {/* Inline Feedback Banner */}
      {localFeedback && (
        <div
          role="status"
          className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold flex items-start justify-between gap-2 ${
            localFeedback.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : localFeedback.type === 'info'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span className="leading-relaxed">{localFeedback.text}</span>
          <button
            type="button"
            onClick={() => setLocalFeedback(null)}
            aria-label={copy.infoCloseBtn}
            className="p-0.5 rounded-md hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
