import type { AppLanguage } from '../types';

export interface DevicePermissionsCopy {
  homeSectionTitle: string;
  homeSectionSubtitle: string;
  modalTitle: string;
  modalSubtitle: string;
  summaryAllReady: string;
  summaryProgress: (granted: number, total: number) => string;
  enableAllBtn: string;
  enablingAllBtn: string;
  recheckBtn: string;
  continueBtn: string;
  closeAria: string;
  statusGranted: string;
  statusPrompt: string;
  statusDenied: string;
  statusUnsupported: string;
  actionAllow: string;
  actionRequesting: string;
  actionOpenPhoneSettings: string;
  actionRecheck: string;
  actionCopySiteSettings: string;
  copiedNotice: string;
  audioTestSuccess: string;
  gpsTitle: string;
  gpsDesc: string;
  notifTitle: string;
  notifDesc: string;
  storageTitle: string;
  storageDesc: string;
  audioTitle: string;
  audioDesc: string;
  bluetoothTitle: string;
  bluetoothDesc: string;
  settingsGuideTitle: (permName: string) => string;
  guideCapacitorHint: string;
  guideAndroidChrome: string;
  guideIosSafari: string;
  guideDesktopChrome: string;
  guideDesktopOther: string;
  readyBannerToast: string;
}

export const DEVICE_PERMISSIONS_COPY: Record<AppLanguage, DevicePermissionsCopy> = {
  id: {
    homeSectionTitle: 'Izin Perangkat Diperlukan',
    homeSectionSubtitle:
      'Aktifkan GPS, notifikasi, penyimpanan, dan suara agar semua fitur Duluin berjalan maksimal.',
    modalTitle: 'Pengaturan Izin Handphone',
    modalSubtitle:
      'Ketuk setiap izin di bawah untuk mengaktifkan langsung atau membuka menu pengaturan izin di HP Anda.',
    summaryAllReady: 'Semua izin aktif! Fitur GPS, notifikasi, sesi tetap, dan suara siap dipakai.',
    summaryProgress: (granted, total) => `${granted} dari ${total} izin aktif`,
    enableAllBtn: 'Izinkan Semua',
    enablingAllBtn: 'Meminta izin...',
    recheckBtn: 'Periksa Ulang',
    continueBtn: 'Lanjutkan ke Aplikasi',
    closeAria: 'Tutup pengaturan izin',
    statusGranted: 'Diizinkan',
    statusPrompt: 'Perlu Izin',
    statusDenied: 'Diblokir di HP',
    statusUnsupported: 'Tidak Didukung',
    actionAllow: 'Izinkan',
    actionRequesting: 'Memproses...',
    actionOpenPhoneSettings: 'Buka Pengaturan HP',
    actionRecheck: 'Sudah Diizinkan · Cek',
    actionCopySiteSettings: 'Salin Link Pengaturan',
    copiedNotice: 'Link pengaturan disalin. Tempel di tab baru untuk membuka izin situs.',
    audioTestSuccess: 'Suara peringatan aktif.',
    gpsTitle: 'Lokasi / GPS',
    gpsDesc: 'Menemukan toko terdekat & pin titik koordinat toko.',
    notifTitle: 'Notifikasi Layar HP',
    notifDesc: 'Info order masuk, proses Sprinter, & pesanan siap diambil saat aplikasi ditutup.',
    storageTitle: 'Penyimpanan & Sesi Tetap',
    storageDesc: 'Menjaga sesi login tidak keluar sendiri & menyimpan katalog offline.',
    audioTitle: 'Suara Peringatan Order',
    audioDesc: 'Membunyikan nada dering otomatis saat ada order masuk atau siap diambil.',
    bluetoothTitle: 'Printer Bluetooth Thermal',
    bluetoothDesc: 'Menghubungkan & mencetak struk kasir langsung via Bluetooth.',
    settingsGuideTitle: (permName) => `Cara mengizinkan ${permName} di pengaturan HP`,
    guideCapacitorHint:
      'Mengarahkan ke menu Info Aplikasi HP. Pilih Izin (Permissions), aktifkan izin ini, lalu kembali ke Duluin.',
    guideAndroidChrome:
      'Ketuk ikon pengatur / gembok di sebelah kiri alamat situs (atau Pengaturan HP -> Aplikasi -> Chrome -> Izin), lalu aktifkan izin ini.',
    guideIosSafari:
      'Buka Pengaturan iPhone -> Safari (atau Aplikasi Duluin) -> Lokasi / Pemberitahuan, pilih Izinkan, lalu kembali ke sini.',
    guideDesktopChrome:
      'Klik ikon pengatur / gembok di bilah alamat browser (atau salin link pengaturan situs), ubah izin menjadi Izinkan, lalu muat ulang status.',
    guideDesktopOther:
      'Buka Pengaturan Browser -> Privasi & Keamanan -> Izin Situs, pilih Izinkan untuk situs ini, lalu ketuk Periksa Ulang.',
    readyBannerToast: 'Semua izin HP sudah aktif. Selamat menggunakan Duluin!',
  },
  en: {
    homeSectionTitle: 'Required Device Permissions',
    homeSectionSubtitle:
      'Enable GPS, notifications, persistent storage, and alert audio so Duluin works at full capability.',
    modalTitle: 'Phone Permission Settings',
    modalSubtitle:
      'Tap any permission below to allow it right away or open your device permission settings.',
    summaryAllReady: 'All permissions active! GPS, notifications, persistent session, and alerts are ready.',
    summaryProgress: (granted, total) => `${granted} of ${total} permissions active`,
    enableAllBtn: 'Allow All',
    enablingAllBtn: 'Requesting...',
    recheckBtn: 'Recheck',
    continueBtn: 'Continue to App',
    closeAria: 'Close permissions dialog',
    statusGranted: 'Allowed',
    statusPrompt: 'Needs Permission',
    statusDenied: 'Blocked on Device',
    statusUnsupported: 'Not Supported',
    actionAllow: 'Allow',
    actionRequesting: 'Requesting...',
    actionOpenPhoneSettings: 'Open Phone Settings',
    actionRecheck: 'Allowed · Recheck',
    actionCopySiteSettings: 'Copy Settings Link',
    copiedNotice: 'Settings link copied. Paste it into a new tab to open site permissions.',
    audioTestSuccess: 'Alert audio enabled.',
    gpsTitle: 'Location / GPS',
    gpsDesc: 'Find nearest stores & capture accurate store coordinates.',
    notifTitle: 'Device Notifications',
    notifDesc: 'Receive order alerts, prep updates & pickup notifications even when closed.',
    storageTitle: 'Persistent Storage & Session',
    storageDesc: 'Keep your login active across restarts and store offline catalog data.',
    audioTitle: 'Order Alert Sound',
    audioDesc: 'Play notification chimes when new orders arrive or are ready for pickup.',
    bluetoothTitle: 'Bluetooth Thermal Printer',
    bluetoothDesc: 'Pair and print POS receipts directly to Bluetooth thermal printers.',
    settingsGuideTitle: (permName) => `How to allow ${permName} in phone settings`,
    guideCapacitorHint:
      'Opening Device App Info. Tap Permissions, enable this permission, then return to Duluin.',
    guideAndroidChrome:
      'Tap the controls/lock icon beside the address bar (or Phone Settings -> Apps -> Chrome -> Permissions) and set this permission to Allow.',
    guideIosSafari:
      'Open iPhone Settings -> Safari (or Duluin) -> Location / Notifications, choose Allow, then return here.',
    guideDesktopChrome:
      'Click the controls/lock icon in your browser address bar (or copy the site settings link), switch to Allow, then recheck.',
    guideDesktopOther:
      'Open Browser Settings -> Privacy & Security -> Site Permissions, set this site to Allow, then tap Recheck.',
    readyBannerToast: 'All phone permissions are active. Enjoy using Duluin!',
  },
  de: {
    homeSectionTitle: 'Erforderliche Geräteberechtigungen',
    homeSectionSubtitle:
      'Aktivieren Sie GPS, Benachrichtigungen, Speicher und Hinweistöne für den vollen Funktionsumfang von Duluin.',
    modalTitle: 'Geräteberechtigungen',
    modalSubtitle:
      'Tippen Sie auf eine Berechtigung, um sie direkt freizugeben oder die Geräteeinstellungen zu öffnen.',
    summaryAllReady: 'Alle Berechtigungen aktiv! GPS, Benachrichtigungen, Sitzung und Töne sind bereit.',
    summaryProgress: (granted, total) => `${granted} von ${total} Berechtigungen aktiv`,
    enableAllBtn: 'Alle erlauben',
    enablingAllBtn: 'Wird angefragt...',
    recheckBtn: 'Erneut prüfen',
    continueBtn: 'Weiter zur App',
    closeAria: 'Berechtigungsdialog schließen',
    statusGranted: 'Erlaubt',
    statusPrompt: 'Erforderlich',
    statusDenied: 'Blockiert',
    statusUnsupported: 'Nicht unterstützt',
    actionAllow: 'Erlauben',
    actionRequesting: 'Wird geprüft...',
    actionOpenPhoneSettings: 'Geräteeinstellungen öffnen',
    actionRecheck: 'Erlaubt · Prüfen',
    actionCopySiteSettings: 'Einstellungslink kopieren',
    copiedNotice: 'Link kopiert. In einem neuen Tab einfügen, um Website-Berechtigungen zu öffnen.',
    audioTestSuccess: 'Hinweistöne aktiv.',
    gpsTitle: 'Standort / GPS',
    gpsDesc: 'Geschäfte in der Nähe finden & Standortkoordinaten speichern.',
    notifTitle: 'Gerätebenachrichtigungen',
    notifDesc: 'Bestellupdates & Abholhinweise erhalten, auch wenn die App geschlossen ist.',
    storageTitle: 'Dauerhafter Speicher & Sitzung',
    storageDesc: 'Anmeldung dauerhaft behalten und Katalogdaten offline sichern.',
    audioTitle: 'Bestell-Hinweiston',
    audioDesc: 'Akustische Signale bei neuen Bestellungen und Abholbereitschaft.',
    bluetoothTitle: 'Bluetooth-Bondrucker',
    bluetoothDesc: 'Kassenbons direkt über Bluetooth-Thermodrucker drucken.',
    settingsGuideTitle: (permName) => `${permName} in den Geräteeinstellungen erlauben`,
    guideCapacitorHint:
      'App-Info wird geöffnet. Wählen Sie Berechtigungen, aktivieren Sie diesen Punkt und kehren Sie zu Duluin zurück.',
    guideAndroidChrome:
      'Tippen Sie auf das Schloss-/Einstellungssymbol neben der Adresszeile (oder Geräteeinstellungen -> Apps -> Chrome -> Berechtigungen) und wählen Sie Zulassen.',
    guideIosSafari:
      'Öffnen Sie iPhone-Einstellungen -> Safari (oder Duluin) -> Standort / Mitteilungen, wählen Sie Erlauben und kehren Sie zurück.',
    guideDesktopChrome:
      'Klicken Sie auf das Symbol in der Adresszeile (oder kopieren Sie den Einstellungslink), wählen Sie Zulassen und prüfen Sie erneut.',
    guideDesktopOther:
      'Öffnen Sie Browser-Einstellungen -> Datenschutz -> Website-Berechtigungen, wählen Sie Zulassen und tippen Sie auf Erneut prüfen.',
    readyBannerToast: 'Alle Geräteberechtigungen sind aktiv!',
  },
  vi: {
    homeSectionTitle: 'Quyền thiết bị cần thiết',
    homeSectionSubtitle:
      'Bật GPS, thông báo, bộ nhớ bền vững và âm thanh cảnh báo để dùng tối đa mọi tính năng Duluin.',
    modalTitle: 'Cài đặt quyền trên điện thoại',
    modalSubtitle:
      'Chạm vào từng quyền bên dưới để cấp phép ngay hoặc mở menu cài đặt quyền trên điện thoại.',
    summaryAllReady: 'Tất cả quyền đã bật! GPS, thông báo, giữ đăng nhập và âm báo đã sẵn sàng.',
    summaryProgress: (granted, total) => `Đã bật ${granted} / ${total} quyền`,
    enableAllBtn: 'Cho phép tất cả',
    enablingAllBtn: 'Đang yêu cầu...',
    recheckBtn: 'Kiểm tra lại',
    continueBtn: 'Tiếp tục vào ứng dụng',
    closeAria: 'Đóng cài đặt quyền',
    statusGranted: 'Đã cho phép',
    statusPrompt: 'Cần cấp quyền',
    statusDenied: 'Đang bị chặn',
    statusUnsupported: 'Không hỗ trợ',
    actionAllow: 'Cho phép',
    actionRequesting: 'Đang xử lý...',
    actionOpenPhoneSettings: 'Mở Cài đặt điện thoại',
    actionRecheck: 'Đã bật · Kiểm tra',
    actionCopySiteSettings: 'Sao chép link cài đặt',
    copiedNotice: 'Đã sao chép link cài đặt. Dán vào tab mới để mở quyền trang web.',
    audioTestSuccess: 'Đã bật âm thanh cảnh báo.',
    gpsTitle: 'Vị trí / GPS',
    gpsDesc: 'Tìm cửa hàng gần bạn & lấy tọa độ cửa hàng chính xác.',
    notifTitle: 'Thông báo điện thoại',
    notifDesc: 'Nhận thông báo đơn mới, đang soạn và sẵn sàng nhận hàng ngay cả khi đóng ứng dụng.',
    storageTitle: 'Bộ nhớ & Giữ đăng nhập',
    storageDesc: 'Giữ phiên đăng nhập bền vững và lưu danh mục khi ngoại tuyến.',
    audioTitle: 'Âm thanh báo đơn',
    audioDesc: 'Phát chuông báo tự động khi có đơn mới hoặc đơn sẵn sàng nhận.',
    bluetoothTitle: 'Máy in nhiệt Bluetooth',
    bluetoothDesc: 'Kết nối và in hóa đơn thu ngân trực tiếp qua Bluetooth.',
    settingsGuideTitle: (permName) => `Cách bật quyền ${permName} trong cài đặt điện thoại`,
    guideCapacitorHint:
      'Đang mở Thông tin ứng dụng. Chọn Quyền, bật quyền này rồi quay lại Duluin.',
    guideAndroidChrome:
      'Chạm biểu tượng ổ khóa / cài đặt cạnh thanh địa chỉ (hoặc Cài đặt -> Ứng dụng -> Chrome -> Quyền) và chọn Cho phép.',
    guideIosSafari:
      'Mở Cài đặt iPhone -> Safari (hoặc Duluin) -> Vị trí / Thông báo, chọn Cho phép rồi quay lại đây.',
    guideDesktopChrome:
      'Nhấn biểu tượng cài đặt ở thanh địa chỉ (hoặc sao chép link cài đặt), đổi thành Cho phép rồi kiểm tra lại.',
    guideDesktopOther:
      'Mở Cài đặt trình duyệt -> Quyền riêng tư -> Quyền trang web, chọn Cho phép rồi nhấn Kiểm tra lại.',
    readyBannerToast: 'Tất cả quyền điện thoại đã sẵn sàng!',
  },
  tl: {
    homeSectionTitle: 'Mga Kailangang Pahintulot sa Device',
    homeSectionSubtitle:
      'I-enable ang GPS, notifications, storage, at alert audio para gumana nang buo ang lahat ng feature ng Duluin.',
    modalTitle: 'Settings ng Pahintulot sa Telepono',
    modalSubtitle:
      'I-tap ang bawat pahintulot sa ibaba para payagan agad o buksan ang settings ng pahintulot sa telepono mo.',
    summaryAllReady: 'Aktibo na ang lahat ng pahintulot! Handa na ang GPS, abiso, session, at tunog.',
    summaryProgress: (granted, total) => `${granted} sa ${total} pahintulot ay aktibo`,
    enableAllBtn: 'Payagan Lahat',
    enablingAllBtn: 'Humihiling...',
    recheckBtn: 'Suriin Ulit',
    continueBtn: 'Magpatuloy sa App',
    closeAria: 'Isara ang mga pahintulot',
    statusGranted: 'Pinayagan',
    statusPrompt: 'Kailangan ng Pahintulot',
    statusDenied: 'Naka-block sa Device',
    statusUnsupported: 'Hindi Suportado',
    actionAllow: 'Payagan',
    actionRequesting: 'Pinoproseso...',
    actionOpenPhoneSettings: 'Buksan ang Settings ng Telepono',
    actionRecheck: 'Pinayagan na · Suriin',
    actionCopySiteSettings: 'Kopyahin ang Link ng Settings',
    copiedNotice: 'Nakopya ang link ng settings. I-paste sa bagong tab para buksan ang pahintulot.',
    audioTestSuccess: 'Aktibo na ang alert audio.',
    gpsTitle: 'Lokasyon / GPS',
    gpsDesc: 'Hanapin ang pinakamalapit na tindahan at i-save ang eksaktong lokasyon.',
    notifTitle: 'Mga Abiso sa Telepono',
    notifDesc: 'Makakuha ng alerto sa bagong order at pickup kahit nakasara ang app.',
    storageTitle: 'Storage at Permanenteng Login',
    storageDesc: 'Panatilihing naka-login ang session at i-save ang offline katalogo.',
    audioTitle: 'Tunog ng Alerto sa Order',
    audioDesc: 'Magpatugtog ng chime kapag may bagong order o handa nang kunin.',
    bluetoothTitle: 'Bluetooth Thermal Printer',
    bluetoothDesc: 'Ikonekta at mag-print ng resibo nang direkta gamit ang Bluetooth.',
    settingsGuideTitle: (permName) => `Paano payagan ang ${permName} sa settings ng telepono`,
    guideCapacitorHint:
      'Binubuksan ang App Info ng telepono. Piliin ang Permissions, i-on ang pahintulot na ito, at bumalik sa Duluin.',
    guideAndroidChrome:
      'I-tap ang icon sa tabi ng address bar (o Phone Settings -> Apps -> Chrome -> Permissions) at piliin ang Allow.',
    guideIosSafari:
      'Buksan ang iPhone Settings -> Safari (o Duluin) -> Location / Notifications, piliin ang Allow, at bumalik dito.',
    guideDesktopChrome:
      'I-click ang icon sa address bar (o kopyahin ang link ng settings), itakda sa Allow, at suriin ulit.',
    guideDesktopOther:
      'Buksan ang Browser Settings -> Privacy -> Site Permissions, itakda sa Allow, at i-tap ang Suriin Ulit.',
    readyBannerToast: 'Aktibo na ang lahat ng pahintulot sa telepono!',
  },
  ko: {
    homeSectionTitle: '필수 기기 권한 설정',
    homeSectionSubtitle:
      'Duluin의 모든 기능을 원활하게 사용하려면 GPS, 알림, 저장소 및 알림음 권한을 허용해 주세요.',
    modalTitle: '휴대폰 권한 설정',
    modalSubtitle:
      '아래 항목을 탭하면 즉시 권한을 요청하거나 휴대폰 권한 설정 화면으로 이동합니다.',
    summaryAllReady: '모든 권한이 허용되었습니다! GPS, 알림, 로그인 유지 및 알림음이 준비되었습니다.',
    summaryProgress: (granted, total) => `${total}개 중 ${granted}개 권한 허용됨`,
    enableAllBtn: '모두 허용하기',
    enablingAllBtn: '요청 중...',
    recheckBtn: '다시 확인',
    continueBtn: '앱으로 계속하기',
    closeAria: '권한 설정 닫기',
    statusGranted: '허용됨',
    statusPrompt: '권한 필요',
    statusDenied: '기기에서 차단됨',
    statusUnsupported: '지원되지 않음',
    actionAllow: '허용',
    actionRequesting: '처리 중...',
    actionOpenPhoneSettings: '휴대폰 설정 열기',
    actionRecheck: '허용 완료 · 확인',
    actionCopySiteSettings: '설정 링크 복사',
    copiedNotice: '설정 링크가 복사되었습니다. 새 탭에 붙여넣어 사이트 권한을 여세요.',
    audioTestSuccess: '알림음이 활성화되었습니다.',
    gpsTitle: '위치 / GPS',
    gpsDesc: '가까운 매장을 찾고 매장 좌표를 정확하게 등록합니다.',
    notifTitle: '휴대폰 알림',
    notifDesc: '앱이 닫혀 있어도 새 주문, 준비 현황 및 픽업 알림을 받습니다.',
    storageTitle: '오프라인 저장 및 로그인 유지',
    storageDesc: '로그인 세션을 안전하게 유지하고 오프라인 카탈로그를 저장합니다.',
    audioTitle: '주문 알림음',
    audioDesc: '새 주문 도착 또는 픽업 준비 완료 시 알림음을 재생합니다.',
    bluetoothTitle: '블루투스 영수증 프린터',
    bluetoothDesc: '블루투스 감열식 프린터를 연결해 영수증을 바로 인쇄합니다.',
    settingsGuideTitle: (permName) => `휴대폰 설정에서 ${permName} 허용 방법`,
    guideCapacitorHint:
      '기기 앱 정보로 이동합니다. [권한]에서 해당 권한을 허용한 뒤 Duluin으로 돌아오세요.',
    guideAndroidChrome:
      '주소창 왼쪽의 설정/자물쇠 아이콘(또는 휴대폰 설정 -> 앱 -> Chrome -> 권한)을 눌러 허용으로 변경하세요.',
    guideIosSafari:
      'iPhone 설정 -> Safari(또는 Duluin) -> 위치 / 알림으로 이동하여 허용을 선택한 뒤 돌아오세요.',
    guideDesktopChrome:
      '브라우저 주소창 왼쪽 아이콘(또는 설정 링크 복사)을 열어 허용으로 변경한 뒤 다시 확인을 누르세요.',
    guideDesktopOther:
      '브라우저 설정 -> 개인정보 및 보안 -> 사이트 권한에서 허용으로 변경한 뒤 다시 확인을 누르세요.',
    readyBannerToast: '모든 휴대폰 권한이 허용되었습니다!',
  },
  ja: {
    homeSectionTitle: '必要な端末権限',
    homeSectionSubtitle:
      'Duluinのすべての機能を最大限に使うため、GPS・通知・保存領域・通知音の許可を有効にしてください。',
    modalTitle: 'スマホの権限設定',
    modalSubtitle:
      '各項目のタップで今すぐ許可を求めるか、端末の権限設定メニューへ移動できます。',
    summaryAllReady: 'すべての権限が許可されました！GPS・通知・ログイン維持・通知音が利用可能です。',
    summaryProgress: (granted, total) => `${total}件中 ${granted}件 許可済み`,
    enableAllBtn: 'すべて許可',
    enablingAllBtn: '確認中...',
    recheckBtn: '再確認',
    continueBtn: 'アプリへ進む',
    closeAria: '権限ダイアログを閉じる',
    statusGranted: '許可済み',
    statusPrompt: '許可が必要',
    statusDenied: '端末でブロック中',
    statusUnsupported: '非対応',
    actionAllow: '許可する',
    actionRequesting: '処理中...',
    actionOpenPhoneSettings: 'スマホ設定を開く',
    actionRecheck: '許可済み・再確認',
    actionCopySiteSettings: '設定リンクをコピー',
    copiedNotice: '設定リンクをコピーしました。新しいタブに貼り付けて開いてください。',
    audioTestSuccess: '通知音が有効になりました。',
    gpsTitle: '位置情報 / GPS',
    gpsDesc: '近くの店舗検索や正確な店舗座標の登録に使用します。',
    notifTitle: '端末通知',
    notifDesc: 'アプリを閉じていても新規注文・準備状況・受取通知が届きます。',
    storageTitle: 'データ保存とログイン維持',
    storageDesc: 'ログイン状態を維持し、オフラインのカタログデータを保護します。',
    audioTitle: '注文アラート音',
    audioDesc: '新規注文や受取準備完了のチャイム音を自動で鳴らします。',
    bluetoothTitle: 'Bluetooth レシートプリンター',
    bluetoothDesc: 'Bluetooth サーマルプリンターへ接続しレシートを印刷します。',
    settingsGuideTitle: (permName) => `端末設定で「${permName}」を許可する方法`,
    guideCapacitorHint:
      'アプリ情報画面を開きます。「権限」からこの項目を許可して Duluin に戻ってください。',
    guideAndroidChrome:
      'アドレスバー横の設定/鍵アイコン（または端末設定 -> アプリ -> Chrome -> 権限）を開き、この権限を許可してください。',
    guideIosSafari:
      'iPhoneの「設定」-> Safari（またはDuluin）-> 位置情報 / 通知 を許可にして戻ってください。',
    guideDesktopChrome:
      'アドレスバー左の設定アイコン（または設定リンクをコピー）から「許可」に変更し、再確認を押してください。',
    guideDesktopOther:
      'ブラウザ設定 -> プライバシーとセキュリティ -> サイトの設定 から許可に変更し、再確認してください。',
    readyBannerToast: '必要な端末権限がすべて有効になりました！',
  },
  ar: {
    homeSectionTitle: 'أذونات الجهاز المطلوبة',
    homeSectionSubtitle:
      'فعّل الموقع (GPS) والإشعارات والتخزين الدائم وصوت التنبيه لتعمل جميع ميزات Duluin بأفضل شكل.',
    modalTitle: 'إعدادات أذونات الهاتف',
    modalSubtitle:
      'اضغط على أي إذن بالأسفل لمنح الإذن مباشرة أو للانتقال إلى قائمة إعدادات الأذونات في هاتفك.',
    summaryAllReady: 'جميع الأذونات مفعّلة! الموقع والإشعارات وحفظ الجلسة والصوت جاهزة للعمل.',
    summaryProgress: (granted, total) => `${granted} من ${total} أذونات مفعّلة`,
    enableAllBtn: 'السماح للجميع',
    enablingAllBtn: 'جارٍ الطلب...',
    recheckBtn: 'إعادة الفحص',
    continueBtn: 'المتابعة إلى التطبيق',
    closeAria: 'إغلاق نافذة الأذونات',
    statusGranted: 'مسموح',
    statusPrompt: 'يتطلب إذنًا',
    statusDenied: 'محظور في الهاتف',
    statusUnsupported: 'غير مدعوم',
    actionAllow: 'سماح',
    actionRequesting: 'جارٍ التفعيل...',
    actionOpenPhoneSettings: 'فتح إعدادات الهاتف',
    actionRecheck: 'تم التفعيل · فحص',
    actionCopySiteSettings: 'نسخ رابط الإعدادات',
    copiedNotice: 'تم نسخ رابط الإعدادات. الصقه في تبويب جديد لفتح أذونات الموقع.',
    audioTestSuccess: 'تم تفعيل صوت التنبيه.',
    gpsTitle: 'الموقع / GPS',
    gpsDesc: 'للعثور على أقرب المتاجر وتحديد إحداثيات المتجر بدقة.',
    notifTitle: 'إشعارات الهاتف',
    notifDesc: 'تلقي تنبيهات الطلبات الجديدة وتجهيزها وجاهزيتها للاستلام حتى عند إغلاق التطبيق.',
    storageTitle: 'التخزين وبقاء الجلسة',
    storageDesc: 'الحفاظ على تسجيل الدخول وحفظ بيانات الكتالوج دون إنترنت.',
    audioTitle: 'صوت تنبيه الطلبات',
    audioDesc: 'تشغيل نغمة التنبيه تلقائيًا عند وصول طلب جديد أو جاهزيته.',
    bluetoothTitle: 'طابعة الإيصالات Bluetooth',
    bluetoothDesc: 'الاتصال بطابعات الإيصالات الحرارية والطباعة مباشرة عبر البلوتوث.',
    settingsGuideTitle: (permName) => `كيفية تفعيل إذن ${permName} من إعدادات الهاتف`,
    guideCapacitorHint:
      'جارٍ فتح معلومات التطبيق. اختر الأذونات، فعّل هذا الإذن ثم ارجع إلى Duluin.',
    guideAndroidChrome:
      'اضغط على رمز القفل أو الضبط بجانب شريط العنوان (أو إعدادات الهاتف -> التطبيقات -> Chrome -> الأذونات) واختر السماح.',
    guideIosSafari:
      'افتح إعدادات iPhone -> Safari (أو Duluin) -> الموقع / الإشعارات، اختر السماح ثم عد إلى هنا.',
    guideDesktopChrome:
      'انقر على رمز الضبط في شريط العنوان (أو انسخ رابط إعدادات الموقع)، غيّره إلى السماح ثم أعد الفحص.',
    guideDesktopOther:
      'افتح إعدادات المتصفح -> الخصوصية والأمان -> أذونات الموقع، فعّل السماح ثم اضغط إعادة الفحص.',
    readyBannerToast: 'تم تفعيل جميع أذونات الهاتف بنجاح!',
  },
  zh: {
    homeSectionTitle: '应用所需设备权限',
    homeSectionSubtitle:
      '开启定位（GPS）、通知、持久化存储及订单提示音，确保 Duluin 全部功能顺畅运行。',
    modalTitle: '手机权限设置',
    modalSubtitle:
      '点击下方任意权限即可立即请求授权，或前往手机系统权限设置页面开启。',
    summaryAllReady: '所有权限均已开启！定位、通知、登录保持与提示音已就绪。',
    summaryProgress: (granted, total) => `已开启 ${granted} / ${total} 项权限`,
    enableAllBtn: '一键全部允许',
    enablingAllBtn: '正在请求...',
    recheckBtn: '重新检测',
    continueBtn: '进入应用',
    closeAria: '关闭权限弹窗',
    statusGranted: '已允许',
    statusPrompt: '需要授权',
    statusDenied: '已在手机中拦截',
    statusUnsupported: '不支持',
    actionAllow: '立即允许',
    actionRequesting: '处理中...',
    actionOpenPhoneSettings: '打开手机权限设置',
    actionRecheck: '已开启 · 重新检测',
    actionCopySiteSettings: '复制设置链接',
    copiedNotice: '设置链接已复制，请在新标签页粘贴打开站点权限设置。',
    audioTestSuccess: '订单提示音已激活。',
    gpsTitle: '位置信息 / GPS',
    gpsDesc: '查找附近门店并精准获取门店或分店经纬度坐标。',
    notifTitle: '手机通知提醒',
    notifDesc: '即使应用关闭，也能在通知栏实时收到新订单、备货及可取货通知。',
    storageTitle: '持久化存储与登录保持',
    storageDesc: '防止系统清理登录状态与离线商品目录数据。',
    audioTitle: '订单提示音',
    audioDesc: '有新订单或订单可取货时自动播放提醒音效。',
    bluetoothTitle: '蓝牙热敏小票打印机',
    bluetoothDesc: '连接蓝牙热敏打印机并直接打印收银小票。',
    settingsGuideTitle: (permName) => `如何在手机设置中开启「${permName}」`,
    guideCapacitorHint:
      '正在打开应用信息页面，请进入“权限管理”开启该权限后返回 Duluin。',
    guideAndroidChrome:
      '请点击地址栏左侧的设置/锁头图标（或打开手机设置 -> 应用 -> Chrome -> 权限），将该权限设为“允许”。',
    guideIosSafari:
      '请打开 iPhone 设置 -> Safari（或 Duluin）-> 位置 / 通知，选择“允许”后返回本页面。',
    guideDesktopChrome:
      '请点击浏览器地址栏左侧的站点设置图标（或复制站点设置链接），将权限改为“允许”后点击重新检测。',
    guideDesktopOther:
      '请打开浏览器设置 -> 隐私与安全 -> 网站权限，将此站点设为“允许”后点击重新检测。',
    readyBannerToast: '手机所需权限已全部开启！',
  },
  pt: {
    homeSectionTitle: 'Permissões do Dispositivo Necessárias',
    homeSectionSubtitle:
      'Ative GPS, notificações, armazenamento e áudio de alertas para utilizar todas as funções da Duluin.',
    modalTitle: 'Definições de Permissões do Telemóvel',
    modalSubtitle:
      'Toque em qualquer permissão abaixo para ativar de imediato ou abrir as definições do telemóvel.',
    summaryAllReady: 'Todas as permissões ativas! GPS, notificações, sessão persistente e alertas prontos.',
    summaryProgress: (granted, total) => `${granted} de ${total} permissões ativas`,
    enableAllBtn: 'Permitir Tudo',
    enablingAllBtn: 'A pedir...',
    recheckBtn: 'Verificar',
    continueBtn: 'Continuar para a App',
    closeAria: 'Fechar permissões',
    statusGranted: 'Permitido',
    statusPrompt: 'Requer Permissão',
    statusDenied: 'Bloqueado no Telemóvel',
    statusUnsupported: 'Não Suportado',
    actionAllow: 'Permitir',
    actionRequesting: 'A processar...',
    actionOpenPhoneSettings: 'Abrir Definições do Telemóvel',
    actionRecheck: 'Permitido · Verificar',
    actionCopySiteSettings: 'Copiar Link de Definições',
    copiedNotice: 'Link copiado. Cole num novo separador para abrir as permissões do site.',
    audioTestSuccess: 'Áudio de alertas ativado.',
    gpsTitle: 'Localização / GPS',
    gpsDesc: 'Encontrar lojas próximas e registar coordenadas com precisão.',
    notifTitle: 'Notificações no Telemóvel',
    notifDesc: 'Receber alertas de novos pedidos e levantamento mesmo com a app fechada.',
    storageTitle: 'Armazenamento & Sessão Ativa',
    storageDesc: 'Manter a sessão iniciada entre reinícios e guardar o catálogo offline.',
    audioTitle: 'Som de Alerta de Pedidos',
    audioDesc: 'Reproduzir aviso sonoro quando chegam novos pedidos ou estão prontos.',
    bluetoothTitle: 'Impressora Térmica Bluetooth',
    bluetoothDesc: 'Ligar e imprimir talões de caixa diretamente por Bluetooth.',
    settingsGuideTitle: (permName) => `Como permitir ${permName} nas definições do telemóvel`,
    guideCapacitorHint:
      'A abrir Informação da App. Toque em Permissões, ative esta opção e volte à Duluin.',
    guideAndroidChrome:
      'Toque no ícone junto à barra de endereço (ou Definições -> Apps -> Chrome -> Permissões) e selecione Permitir.',
    guideIosSafari:
      'Abra Definições do iPhone -> Safari (ou Duluin) -> Localização / Notificações, escolha Permitir e volte aqui.',
    guideDesktopChrome:
      'Clique no ícone da barra de endereço (ou copie o link das definições), mude para Permitir e verifique novamente.',
    guideDesktopOther:
      'Abra Definições do Navegador -> Privacidade -> Permissões do Site, escolha Permitir e toque em Verificar.',
    readyBannerToast: 'Todas as permissões do telemóvel estão ativas!',
  },
  ms: {
    homeSectionTitle: 'Kebenaran Peranti Diperlukan',
    homeSectionSubtitle:
      'Aktifkan GPS, pemberitahuan, storan kekal, dan bunyi amaran supaya semua ciri Duluin berfungsi sepenuhnya.',
    modalTitle: 'Tetapan Kebenaran Telefon',
    modalSubtitle:
      'Ketik setiap kebenaran di bawah untuk aktifkan terus atau buka menu tetapan kebenaran telefon anda.',
    summaryAllReady: 'Semua kebenaran aktif! GPS, pemberitahuan, sesi kekal, dan amaran sudah sedia.',
    summaryProgress: (granted, total) => `${granted} daripada ${total} kebenaran aktif`,
    enableAllBtn: 'Benarkan Semua',
    enablingAllBtn: 'Meminta izin...',
    recheckBtn: 'Semak Semula',
    continueBtn: 'Teruskan ke Aplikasi',
    closeAria: 'Tutup tetapan kebenaran',
    statusGranted: 'Dibenarkan',
    statusPrompt: 'Perlu Kebenaran',
    statusDenied: 'Disekat di Telefon',
    statusUnsupported: 'Tidak Disokong',
    actionAllow: 'Benarkan',
    actionRequesting: 'Memproses...',
    actionOpenPhoneSettings: 'Buka Tetapan Telefon',
    actionRecheck: 'Sudah Dibenarkan · Semak',
    actionCopySiteSettings: 'Salin Pautan Tetapan',
    copiedNotice: 'Pautan tetapan disalin. Tampal dalam tab baharu untuk buka kebenaran laman.',
    audioTestSuccess: 'Bunyi amaran diaktifkan.',
    gpsTitle: 'Lokasi / GPS',
    gpsDesc: 'Cari kedai berhampiran & simpan koordinat kedai dengan tepat.',
    notifTitle: 'Pemberitahuan Telefon',
    notifDesc: 'Terima makluman pesanan baharu, penyediaan & sedia diambil walaupun aplikasi ditutup.',
    storageTitle: 'Storan Kekal & Sesi Login',
    storageDesc: 'Kekalkan log masuk walaupun aplikasi ditutup dan simpan katalog luar talian.',
    audioTitle: 'Bunyi Amaran Pesanan',
    audioDesc: 'Mainkan nada dering automatik apabila pesanan masuk atau sedia diambil.',
    bluetoothTitle: 'Pencetak Terma Bluetooth',
    bluetoothDesc: 'Sambung & cetak resit juruwang terus melalui Bluetooth.',
    settingsGuideTitle: (permName) => `Cara membenarkan ${permName} di tetapan telefon`,
    guideCapacitorHint:
      'Membuka Maklumat Aplikasi Telefon. Pilih Kebenaran (Permissions), aktifkan kebenaran ini, lalu kembali ke Duluin.',
    guideAndroidChrome:
      'Ketik ikon tetapan / kunci di sebelah bar alamat (atau Tetapan Telefon -> Aplikasi -> Chrome -> Kebenaran) dan pilih Benarkan.',
    guideIosSafari:
      'Buka Tetapan iPhone -> Safari (atau Duluin) -> Lokasi / Pemberitahuan, pilih Benarkan, lalu kembali ke sini.',
    guideDesktopChrome:
      'Klik ikon tetapan di bar alamat pelayar (atau salin pautan tetapan laman), tukar kepada Benarkan, lalu semak semula.',
    guideDesktopOther:
      'Buka Tetapan Pelayar -> Privasi & Keselamatan -> Kebenaran Laman, tukar kepada Benarkan, lalu ketik Semak Semula.',
    readyBannerToast: 'Semua kebenaran telefon telah diaktifkan!',
  },
};
