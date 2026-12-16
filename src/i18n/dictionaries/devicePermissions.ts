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
  guideAndroidNotifExtra: string;
  guideIosSafari: string;
  guideDesktopChrome: string;
  guideDesktopOther: string;
  readyBannerToast: string;
  actionPhoneNotifSettings: string;
  diagSectionTitle: string;
  diagPermissionLabel: string;
  diagServiceWorkerLabel: string;
  diagFcmTokenLabel: string;
  diagSwActive: string;
  diagSwInstalling: string;
  diagSwMissing: string;
  diagSwUnsupported: string;
  diagTokenMissing: string;
  diagTestFlow1Btn: string;
  diagTestFlow2Btn: string;
  diagTestingBtn: string;
  diagTestSent: (title: string) => string;
  diagTestNeedPerm: string;
  hideDoneBtn: string;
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
    notifDesc: 'Ketuk untuk langsung membuka pengaturan notifikasi HP agar order masuk & siap diambil selalu tampil.',
    storageTitle: 'Penyimpanan & Sesi Tetap',
    storageDesc: 'Menjaga sesi login tidak keluar sendiri & menyimpan katalog offline.',
    audioTitle: 'Suara Peringatan Order',
    audioDesc: 'Membunyikan nada dering otomatis saat ada order masuk atau siap diambil.',
    bluetoothTitle: 'Printer Bluetooth Thermal',
    bluetoothDesc: 'Menghubungkan & mencetak struk kasir langsung via Bluetooth.',
    settingsGuideTitle: (permName) => `Cara mengizinkan ${permName} di pengaturan HP`,
    guideCapacitorHint:
      'Mengarahkan ke menu Notifikasi / Info Aplikasi di Pengaturan HP Anda. Aktifkan notifikasi layar & izin terkait lalu kembali ke Duluin.',
    guideAndroidChrome:
      'Ketuk ikon pengatur / gembok di sebelah kiri alamat situs (atau Pengaturan HP -> Aplikasi -> Chrome -> Izin), lalu aktifkan izin ini.',
    guideAndroidNotifExtra:
      'Pengaturan Notifikasi Layar HP Android: Buka Pengaturan HP -> Aplikasi -> Chrome (atau Duluin) -> Pemberitahuan -> Aktifkan Tampilkan Notifikasi, Pop-up Layar, & Layar Kunci.',
    guideIosSafari:
      'Buka Pengaturan iPhone -> Safari (atau Aplikasi Duluin) -> Lokasi / Pemberitahuan, pilih Izinkan, lalu kembali ke sini.',
    guideDesktopChrome:
      'Klik ikon pengatur / gembok di bilah alamat browser (atau salin link pengaturan situs), ubah izin menjadi Izinkan, lalu muat ulang status.',
    guideDesktopOther:
      'Buka Pengaturan Browser -> Privasi & Keamanan -> Izin Situs, pilih Izinkan untuk situs ini, lalu ketuk Periksa Ulang.',
    readyBannerToast: 'Semua izin HP sudah aktif. Selamat menggunakan Duluin!',
    actionPhoneNotifSettings: 'Pengaturan HP',
    diagSectionTitle: 'Diagnostik & Tes Notifikasi Push',
    diagPermissionLabel: 'Izin Notifikasi',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'Token FCM',
    diagSwActive: 'Aktif',
    diagSwInstalling: 'Menyiapkan',
    diagSwMissing: 'Belum aktif',
    diagSwUnsupported: 'Tidak didukung',
    diagTokenMissing: 'Belum terdaftar',
    diagTestFlow1Btn: 'Tes Notifikasi (Sprinter)',
    diagTestFlow2Btn: 'Tes Notifikasi (Konsumen)',
    diagTestingBtn: 'Mengirim...',
    diagTestSent: (title) => `Notifikasi tes dikirim: "${title}"`,
    diagTestNeedPerm: 'Aktifkan izin Notifikasi Layar HP terlebih dahulu untuk menjalankan tes.',
    hideDoneBtn: 'Sudah Diatur · Hilangkan',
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
    notifDesc: 'Tap to jump into phone notification settings so incoming orders and pickup alerts always appear.',
    storageTitle: 'Persistent Storage & Session',
    storageDesc: 'Keep your login active across restarts and store offline catalog data.',
    audioTitle: 'Order Alert Sound',
    audioDesc: 'Play notification chimes when new orders arrive or are ready for pickup.',
    bluetoothTitle: 'Bluetooth Thermal Printer',
    bluetoothDesc: 'Pair and print POS receipts directly to Bluetooth thermal printers.',
    settingsGuideTitle: (permName) => `How to allow ${permName} in phone settings`,
    guideCapacitorHint:
      'Opening Phone App Notification Settings. Enable lock-screen & banner notifications, then return to Duluin.',
    guideAndroidChrome:
      'Tap the controls/lock icon beside the address bar (or Phone Settings -> Apps -> Chrome -> Permissions) and set this permission to Allow.',
    guideAndroidNotifExtra:
      'Android Phone Screen Notifications: Open Phone Settings -> Apps -> Chrome (or Duluin) -> Notifications -> Enable Show Notifications, Pop-ups & Lock Screen.',
    guideIosSafari:
      'Open iPhone Settings -> Safari (or Duluin) -> Location / Notifications, choose Allow, then return here.',
    guideDesktopChrome:
      'Click the controls/lock icon in your browser address bar (or copy the site settings link), switch to Allow, then recheck.',
    guideDesktopOther:
      'Open Browser Settings -> Privacy & Security -> Site Permissions, set this site to Allow, then tap Recheck.',
    readyBannerToast: 'All phone permissions are active. Enjoy using Duluin!',
    actionPhoneNotifSettings: 'Phone Settings',
    diagSectionTitle: 'Push Notification Diagnostics & Test',
    diagPermissionLabel: 'Notification Permission',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM Token',
    diagSwActive: 'Active',
    diagSwInstalling: 'Installing',
    diagSwMissing: 'Not active',
    diagSwUnsupported: 'Unsupported',
    diagTokenMissing: 'Not registered',
    diagTestFlow1Btn: 'Test Notification (Sprinter)',
    diagTestFlow2Btn: 'Test Notification (Consumer)',
    diagTestingBtn: 'Sending...',
    diagTestSent: (title) => `Test notification sent: "${title}"`,
    diagTestNeedPerm: 'Please allow device notifications first before sending a test alert.',
    hideDoneBtn: 'Configured · Hide',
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
    notifDesc: 'Tippen Sie hier, um die Handy-Benachrichtigungseinstellungen für Bestellhinweise direkt zu öffnen.',
    storageTitle: 'Dauerhafter Speicher & Sitzung',
    storageDesc: 'Anmeldung dauerhaft behalten und Katalogdaten offline sichern.',
    audioTitle: 'Bestell-Hinweiston',
    audioDesc: 'Akustische Signale bei neuen Bestellungen und Abholbereitschaft.',
    bluetoothTitle: 'Bluetooth-Bondrucker',
    bluetoothDesc: 'Kassenbons direkt über Bluetooth-Thermodrucker drucken.',
    settingsGuideTitle: (permName) => `${permName} in den Geräteeinstellungen erlauben`,
    guideCapacitorHint:
      'Benachrichtigungseinstellungen werden geöffnet. Aktivieren Sie dort Sperrbildschirm- & Banner-Mitteilungen und kehren Sie zu Duluin zurück.',
    guideAndroidChrome:
      'Tippen Sie auf das Schloss-/Einstellungssymbol neben der Adresszeile (oder Geräteeinstellungen -> Apps -> Chrome -> Berechtigungen) und wählen Sie Zulassen.',
    guideAndroidNotifExtra:
      'Android-Bildschirmbenachrichtigungen: Geräteeinstellungen -> Apps -> Chrome (oder Duluin) -> Benachrichtigungen -> Pop-ups & Sperrbildschirm aktivieren.',
    guideIosSafari:
      'Öffnen Sie iPhone-Einstellungen -> Safari (oder Duluin) -> Standort / Mitteilungen, wählen Sie Erlauben und kehren Sie zurück.',
    guideDesktopChrome:
      'Klicken Sie auf das Symbol in der Adresszeile (oder kopieren Sie den Einstellungslink), wählen Sie Zulassen und prüfen Sie erneut.',
    guideDesktopOther:
      'Öffnen Sie Browser-Einstellungen -> Datenschutz -> Website-Berechtigungen, wählen Sie Zulassen und tippen Sie auf Erneut prüfen.',
    readyBannerToast: 'Alle Geräteberechtigungen sind aktiv!',
    actionPhoneNotifSettings: 'Geräteeinstellungen',
    diagSectionTitle: 'Push-Diagnose & Testbenachrichtigung',
    diagPermissionLabel: 'Benachrichtigungen',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM-Token',
    diagSwActive: 'Aktiv',
    diagSwInstalling: 'Wird installiert',
    diagSwMissing: 'Nicht aktiv',
    diagSwUnsupported: 'Nicht unterstützt',
    diagTokenMissing: 'Nicht registriert',
    diagTestFlow1Btn: 'Testbenachrichtigung (Sprinter)',
    diagTestFlow2Btn: 'Testbenachrichtigung (Kunde)',
    diagTestingBtn: 'Wird gesendet...',
    diagTestSent: (title) => `Testbenachrichtigung gesendet: "${title}"`,
    diagTestNeedPerm: 'Bitte erlauben Sie zuerst Gerätebenachrichtigungen für den Test.',
    hideDoneBtn: 'Eingerichtet · Ausblenden',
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
    notifDesc: 'Chạm để mở cài đặt thông báo màn hình điện thoại giúp luôn nhận tin đơn hàng.',
    storageTitle: 'Bộ nhớ & Giữ đăng nhập',
    storageDesc: 'Giữ phiên đăng nhập bền vững và lưu danh mục khi ngoại tuyến.',
    audioTitle: 'Âm thanh báo đơn',
    audioDesc: 'Phát chuông báo tự động khi có đơn mới hoặc đơn sẵn sàng nhận.',
    bluetoothTitle: 'Máy in nhiệt Bluetooth',
    bluetoothDesc: 'Kết nối và in hóa đơn thu ngân trực tiếp qua Bluetooth.',
    settingsGuideTitle: (permName) => `Cách bật quyền ${permName} trong cài đặt điện thoại`,
    guideCapacitorHint:
      'Đang mở Cài đặt Thông báo ứng dụng. Hãy bật thông báo màn hình khóa & biểu ngữ rồi quay lại Duluin.',
    guideAndroidChrome:
      'Chạm biểu tượng ổ khóa / cài đặt cạnh thanh địa chỉ (hoặc Cài đặt -> Ứng dụng -> Chrome -> Quyền) và chọn Cho phép.',
    guideAndroidNotifExtra:
      'Thông báo màn hình Android: Mở Cài đặt -> Ứng dụng -> Chrome (hoặc Duluin) -> Thông báo -> Bật Hiển thị thông báo, Pop-up & Màn hình khóa.',
    guideIosSafari:
      'Mở Cài đặt iPhone -> Safari (hoặc Duluin) -> Vị trí / Thông báo, chọn Cho phép rồi quay lại đây.',
    guideDesktopChrome:
      'Nhấn biểu tượng cài đặt ở thanh địa chỉ (hoặc sao chép link cài đặt), đổi thành Cho phép rồi kiểm tra lại.',
    guideDesktopOther:
      'Mở Cài đặt trình duyệt -> Quyền riêng tư -> Quyền trang web, chọn Cho phép rồi nhấn Kiểm tra lại.',
    readyBannerToast: 'Tất cả quyền điện thoại đã sẵn sàng!',
    actionPhoneNotifSettings: 'Cài đặt ĐT',
    diagSectionTitle: 'Kiểm tra & Chẩn đoán Thông báo Push',
    diagPermissionLabel: 'Quyền thông báo',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM Token',
    diagSwActive: 'Đang hoạt động',
    diagSwInstalling: 'Đang cài đặt',
    diagSwMissing: 'Chưa bật',
    diagSwUnsupported: 'Không hỗ trợ',
    diagTokenMissing: 'Chưa đăng ký',
    diagTestFlow1Btn: 'Thử thông báo (Sprinter)',
    diagTestFlow2Btn: 'Thử thông báo (Khách hàng)',
    diagTestingBtn: 'Đang gửi...',
    diagTestSent: (title) => `Đã gửi thông báo thử: "${title}"`,
    diagTestNeedPerm: 'Vui lòng cấp quyền thông báo điện thoại trước khi chạy thử nghiệm.',
    hideDoneBtn: 'Đã cài đặt · Ẩn',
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
    notifDesc: 'I-tap para direktang buksan ang settings ng notification sa telepono para laging lumabas ang mga order.',
    storageTitle: 'Storage at Permanenteng Login',
    storageDesc: 'Panatilihing naka-login ang session at i-save ang offline katalogo.',
    audioTitle: 'Tunog ng Alerto sa Order',
    audioDesc: 'Magpatugtog ng chime kapag may bagong order o handa nang kunin.',
    bluetoothTitle: 'Bluetooth Thermal Printer',
    bluetoothDesc: 'Ikonekta at mag-print ng resibo nang direkta gamit ang Bluetooth.',
    settingsGuideTitle: (permName) => `Paano payagan ang ${permName} sa settings ng telepono`,
    guideCapacitorHint:
      'Binubuksan ang Notification Settings ng App. I-on ang lock-screen at banner notifications, at bumalik sa Duluin.',
    guideAndroidChrome:
      'I-tap ang icon sa tabi ng address bar (o Phone Settings -> Apps -> Chrome -> Permissions) at piliin ang Allow.',
    guideAndroidNotifExtra:
      'Android Screen Notifications: Buksan ang Phone Settings -> Apps -> Chrome (o Duluin) -> Notifications -> I-on ang Show Notifications, Pop-ups at Lock Screen.',
    guideIosSafari:
      'Buksan ang iPhone Settings -> Safari (o Duluin) -> Location / Notifications, piliin ang Allow, at bumalik dito.',
    guideDesktopChrome:
      'I-click ang icon sa address bar (o kopyahin ang link ng settings), itakda sa Allow, at suriin ulit.',
    guideDesktopOther:
      'Buksan ang Browser Settings -> Privacy -> Site Permissions, itakda sa Allow, at i-tap ang Suriin Ulit.',
    readyBannerToast: 'Aktibo na ang lahat ng pahintulot sa telepono!',
    actionPhoneNotifSettings: 'Settings ng CP',
    diagSectionTitle: 'Push Notification Diagnostics at Pagsubok',
    diagPermissionLabel: 'Pahintulot sa Abiso',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM Token',
    diagSwActive: 'Aktibo',
    diagSwInstalling: 'Ini-install',
    diagSwMissing: 'Hindi aktibo',
    diagSwUnsupported: 'Hindi suportado',
    diagTokenMissing: 'Hindi pa nakarehistro',
    diagTestFlow1Btn: 'Subukan ang Abiso (Sprinter)',
    diagTestFlow2Btn: 'Subukan ang Abiso (Mamimili)',
    diagTestingBtn: 'Ipinapadala...',
    diagTestSent: (title) => `Naipadala ang pansubok na abiso: "${title}"`,
    diagTestNeedPerm: 'Payagan muna ang mga abiso sa telepono bago magpadala ng pagsubok.',
    hideDoneBtn: 'Naayos na · Itago',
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
    notifTitle: '휴대폰 화면 알림',
    notifDesc: '탭하면 휴대폰 알림 설정으로 바로 이동해 주문 및 픽업 알림을 항상 표시할 수 있습니다.',
    storageTitle: '오프라인 저장 및 로그인 유지',
    storageDesc: '로그인 세션을 안전하게 유지하고 오프라인 카탈로그를 저장합니다.',
    audioTitle: '주문 알림음',
    audioDesc: '새 주문 도착 또는 픽업 준비 완료 시 알림음을 재생합니다.',
    bluetoothTitle: '블루투스 영수증 프린터',
    bluetoothDesc: '블루투스 감열식 프린터를 연결해 영수증을 바로 인쇄합니다.',
    settingsGuideTitle: (permName) => `휴대폰 설정에서 ${permName} 허용 방법`,
    guideCapacitorHint:
      '휴대폰 알림 설정으로 이동합니다. 잠금 화면 및 배너 알림을 켠 뒤 Duluin으로 돌아오세요.',
    guideAndroidChrome:
      '주소창 왼쪽의 설정/자물쇠 아이콘(또는 휴대폰 설정 -> 앱 -> Chrome -> 권한)을 눌러 허용으로 변경하세요.',
    guideAndroidNotifExtra:
      'Android 화면 알림 설정: 휴대폰 설정 -> 앱 -> Chrome(또는 Duluin) -> 알림 -> 알림 표시, 팝업 및 잠금 화면 알림을 켜세요.',
    guideIosSafari:
      'iPhone 설정 -> Safari(또는 Duluin) -> 위치 / 알림으로 이동하여 허용을 선택한 뒤 돌아오세요.',
    guideDesktopChrome:
      '브라우저 주소창 왼쪽 아이콘(또는 설정 링크 복사)을 열어 허용으로 변경한 뒤 다시 확인을 누르세요.',
    guideDesktopOther:
      '브라우저 설정 -> 개인정보 및 보안 -> 사이트 권한에서 허용으로 변경한 뒤 다시 확인을 누르세요.',
    readyBannerToast: '모든 휴대폰 권한이 허용되었습니다!',
    actionPhoneNotifSettings: '휴대폰 설정',
    diagSectionTitle: '푸시 알림 진단 및 테스트',
    diagPermissionLabel: '알림 권한',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM 토큰',
    diagSwActive: '활성',
    diagSwInstalling: '설치 중',
    diagSwMissing: '비활성',
    diagSwUnsupported: '지원되지 않음',
    diagTokenMissing: '미등록',
    diagTestFlow1Btn: '알림 테스트 (Sprinter)',
    diagTestFlow2Btn: '알림 테스트 (소비자)',
    diagTestingBtn: '전송 중...',
    diagTestSent: (title) => `테스트 알림 전송됨: "${title}"`,
    diagTestNeedPerm: '테스트를 실행하려면 먼저 휴대폰 알림 권한을 허용해 주세요.',
    hideDoneBtn: '설정 완료 · 숨기기',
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
    notifTitle: 'スマホ画面通知',
    notifDesc: 'タップするとスマホの通知設定へ進み、新規注文や受取案内を常に表示できます。',
    storageTitle: 'データ保存とログイン維持',
    storageDesc: 'ログイン状態を維持し、オフラインのカタログデータを保護します。',
    audioTitle: '注文アラート音',
    audioDesc: '新規注文や受取準備完了のチャイム音を自動で鳴らします。',
    bluetoothTitle: 'Bluetooth レシートプリンター',
    bluetoothDesc: 'Bluetooth サーマルプリンターへ接続しレシートを印刷します。',
    settingsGuideTitle: (permName) => `端末設定で「${permName}」を許可する方法`,
    guideCapacitorHint:
      'アプリの通知設定を開きます。ロック画面通知やポップアップを有効にして Duluin に戻ってください。',
    guideAndroidChrome:
      'アドレスバー横の設定/鍵アイコン（または端末設定 -> アプリ -> Chrome -> 権限）を開き、この権限を許可してください。',
    guideAndroidNotifExtra:
      'Android 画面通知設定：端末の設定 -> アプリ -> Chrome（または Duluin）-> 通知 -> ロック画面とポップアップ通知をオンにしてください。',
    guideIosSafari:
      'iPhoneの「設定」-> Safari（またはDuluin）-> 位置情報 / 通知 を許可にして戻ってください。',
    guideDesktopChrome:
      'アドレスバー左の設定アイコン（または設定リンクをコピー）から「許可」に変更し、再確認を押してください。',
    guideDesktopOther:
      'ブラウザ設定 -> プライバシーとセキュリティ -> サイトの設定 から許可に変更し、再確認してください。',
    readyBannerToast: '必要な端末権限がすべて有効になりました！',
    actionPhoneNotifSettings: 'スマホ設定',
    diagSectionTitle: 'プッシュ通知診断とテスト',
    diagPermissionLabel: '通知権限',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM トークン',
    diagSwActive: '有効',
    diagSwInstalling: '準備中',
    diagSwMissing: '未起動',
    diagSwUnsupported: '非対応',
    diagTokenMissing: '未登録',
    diagTestFlow1Btn: '通知テスト (Sprinter)',
    diagTestFlow2Btn: '通知テスト (消費者)',
    diagTestingBtn: '送信中...',
    diagTestSent: (title) => `テスト通知を送信しました: "${title}"`,
    diagTestNeedPerm: 'テスト通知を送る前にスマホ通知を許可してください。',
    hideDoneBtn: '設定済み・非表示にする',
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
    notifTitle: 'إشعارات شاشة الهاتف',
    notifDesc: 'اضغط للانتقال إلى إعدادات إشعارات الهاتف لضمان ظهور تنبيهات الطلبات دائمًا.',
    storageTitle: 'التخزين وبقاء الجلسة',
    storageDesc: 'الحفاظ على تسجيل الدخول وحفظ بيانات الكتالوج دون إنترنت.',
    audioTitle: 'صوت تنبيه الطلبات',
    audioDesc: 'تشغيل نغمة التنبيه تلقائيًا عند وصول طلب جديد أو جاهزيته.',
    bluetoothTitle: 'طابعة الإيصالات Bluetooth',
    bluetoothDesc: 'الاتصال بطابعات الإيصالات الحرارية والطباعة مباشرة عبر البلوتوث.',
    settingsGuideTitle: (permName) => `كيفية تفعيل إذن ${permName} من إعدادات الهاتف`,
    guideCapacitorHint:
      'جارٍ فتح إعدادات إشعارات التطبيق. فعّل إشعارات شاشة القفل والشاشة المنبثقة ثم ارجع إلى Duluin.',
    guideAndroidChrome:
      'اضغط على رمز القفل أو الضبط بجانب شريط العنوان (أو إعدادات الهاتف -> التطبيقات -> Chrome -> الأذونات) واختر السماح.',
    guideAndroidNotifExtra:
      'إعدادات إشعارات شاشة Android: إعدادات الهاتف -> التطبيقات -> Chrome (أو Duluin) -> الإشعارات -> فعّل الإشعارات المنبثقة وشاشة القفل.',
    guideIosSafari:
      'افتح إعدادات iPhone -> Safari (أو Duluin) -> الموقع / الإشعارات، اختر السماح ثم عد إلى هنا.',
    guideDesktopChrome:
      'انقر على رمز الضبط في شريط العنوان (أو انسخ رابط إعدادات الموقع)، غيّره إلى السماح ثم أعد الفحص.',
    guideDesktopOther:
      'افتح إعدادات المتصفح -> الخصوصية والأمان -> أذونات الموقع، فعّل السماح ثم اضغط إعادة الفحص.',
    readyBannerToast: 'تم تفعيل جميع أذونات الهاتف بنجاح!',
    actionPhoneNotifSettings: 'إعدادات الهاتف',
    diagSectionTitle: 'تشخيص واختبار إشعارات الدفع',
    diagPermissionLabel: 'إذن الإشعارات',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'رمز FCM',
    diagSwActive: 'نشط',
    diagSwInstalling: 'قيد التثبيت',
    diagSwMissing: 'غير نشط',
    diagSwUnsupported: 'غير مدعوم',
    diagTokenMissing: 'غير مسجّل',
    diagTestFlow1Btn: 'اختبار إشعار (Sprinter)',
    diagTestFlow2Btn: 'اختبار إشعار (المستهلك)',
    diagTestingBtn: 'جارٍ الإرسال...',
    diagTestSent: (title) => `تم إرسال إشعار الاختبار: "${title}"`,
    diagTestNeedPerm: 'يرجى السماح بإشعارات الهاتف أولًا قبل إرسال الاختبار.',
    hideDoneBtn: 'تم الضبط · إخفاء',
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
    notifTitle: '手机屏幕通知',
    notifDesc: '点击直接跳转手机通知设置，确保新订单与可取货提醒实时弹出。',
    storageTitle: '持久化存储与登录保持',
    storageDesc: '防止系统清理登录状态与离线商品目录数据。',
    audioTitle: '订单提示音',
    audioDesc: '有新订单或订单可取货时自动播放提醒音效。',
    bluetoothTitle: '蓝牙热敏小票打印机',
    bluetoothDesc: '连接蓝牙热敏打印机并直接打印收银小票。',
    settingsGuideTitle: (permName) => `如何在手机设置中开启「${permName}」`,
    guideCapacitorHint:
      '正在打开手机应用通知设置，请开启锁屏通知和横幅弹窗后返回 Duluin。',
    guideAndroidChrome:
      '请点击地址栏左侧的设置/锁头图标（或打开手机设置 -> 应用 -> Chrome -> 权限），将该权限设为“允许”。',
    guideAndroidNotifExtra:
      'Android 屏幕通知设置：打开手机设置 -> 应用 -> Chrome（或 Duluin）-> 通知 -> 开启允许通知、悬浮横幅和锁屏通知。',
    guideIosSafari:
      '请打开 iPhone 设置 -> Safari（或 Duluin）-> 位置 / 通知，选择“允许”后返回本页面。',
    guideDesktopChrome:
      '请点击浏览器地址栏左侧的站点设置图标（或复制站点设置链接），将权限改为“允许”后点击重新检测。',
    guideDesktopOther:
      '请打开浏览器设置 -> 隐私与安全 -> 网站权限，将此站点设为“允许”后点击重新检测。',
    readyBannerToast: '手机所需权限已全部开启！',
    actionPhoneNotifSettings: '手机通知设置',
    diagSectionTitle: '推送通知诊断与测试',
    diagPermissionLabel: '通知权限',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'FCM 令牌',
    diagSwActive: '已激活',
    diagSwInstalling: '安装中',
    diagSwMissing: '未激活',
    diagSwUnsupported: '不支持',
    diagTokenMissing: '尚未注册',
    diagTestFlow1Btn: '测试通知 (Sprinter)',
    diagTestFlow2Btn: '测试通知 (消费者)',
    diagTestingBtn: '发送中...',
    diagTestSent: (title) => `测试通知已发送：“${title}”`,
    diagTestNeedPerm: '请先允许手机屏幕通知权限，再执行测试通知。',
    hideDoneBtn: '已设置 · 隐藏',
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
    notifDesc: 'Toque para abrir diretamente as definições de notificações do telemóvel para pedidos e avisos.',
    storageTitle: 'Armazenamento & Sessão Ativa',
    storageDesc: 'Manter a sessão iniciada entre reinícios e guardar o catálogo offline.',
    audioTitle: 'Som de Alerta de Pedidos',
    audioDesc: 'Reproduzir aviso sonoro quando chegam novos pedidos ou estão prontos.',
    bluetoothTitle: 'Impressora Térmica Bluetooth',
    bluetoothDesc: 'Ligar e imprimir talões de caixa diretamente por Bluetooth.',
    settingsGuideTitle: (permName) => `Como permitir ${permName} nas definições do telemóvel`,
    guideCapacitorHint:
      'A abrir Definições de Notificações da App. Ative alertas no ecrã bloqueado e volte à Duluin.',
    guideAndroidChrome:
      'Toque no ícone junto à barra de endereço (ou Definições -> Apps -> Chrome -> Permissões) e selecione Permitir.',
    guideAndroidNotifExtra:
      'Notificações no Ecrã Android: Definições do Telemóvel -> Apps -> Chrome (ou Duluin) -> Notificações -> Ativar Pop-ups e Ecrã Bloqueado.',
    guideIosSafari:
      'Abra Definições do iPhone -> Safari (ou Duluin) -> Localização / Notificações, escolha Permitir e volte aqui.',
    guideDesktopChrome:
      'Clique no ícone da barra de endereço (ou copie o link das definições), mude para Permitir e verifique novamente.',
    guideDesktopOther:
      'Abra Definições do Navegador -> Privacidade -> Permissões do Site, escolha Permitir e toque em Verificar.',
    readyBannerToast: 'Todas as permissões do telemóvel estão ativas!',
    actionPhoneNotifSettings: 'Definições HP',
    diagSectionTitle: 'Diagnóstico e Teste de Notificações Push',
    diagPermissionLabel: 'Permissão de Notificação',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'Token FCM',
    diagSwActive: 'Ativo',
    diagSwInstalling: 'A instalar',
    diagSwMissing: 'Inativo',
    diagSwUnsupported: 'Não suportado',
    diagTokenMissing: 'Não registado',
    diagTestFlow1Btn: 'Testar Notificação (Sprinter)',
    diagTestFlow2Btn: 'Testar Notificação (Consumidor)',
    diagTestingBtn: 'A enviar...',
    diagTestSent: (title) => `Notificação de teste enviada: "${title}"`,
    diagTestNeedPerm: 'Permita primeiro as notificações no telemóvel antes de testar.',
    hideDoneBtn: 'Configurado · Ocultar',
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
    notifTitle: 'Pemberitahuan Skrin Telefon',
    notifDesc: 'Ketik untuk terus membuka tetapan pemberitahuan telefon agar pesanan masuk & siap diambil sentiasa muncul.',
    storageTitle: 'Storan Kekal & Sesi Login',
    storageDesc: 'Kekalkan log masuk walaupun aplikasi ditutup dan simpan katalog luar talian.',
    audioTitle: 'Bunyi Amaran Pesanan',
    audioDesc: 'Mainkan nada dering automatik apabila pesanan masuk atau sedia diambil.',
    bluetoothTitle: 'Pencetak Terma Bluetooth',
    bluetoothDesc: 'Sambung & cetak resit juruwang terus melalui Bluetooth.',
    settingsGuideTitle: (permName) => `Cara membenarkan ${permName} di tetapan telefon`,
    guideCapacitorHint:
      'Membuka Tetapan Pemberitahuan Aplikasi. Aktifkan pemberitahuan skrin kunci & sepanduk lalu kembali ke Duluin.',
    guideAndroidChrome:
      'Ketik ikon tetapan / kunci di sebelah bar alamat (atau Tetapan Telefon -> Aplikasi -> Chrome -> Kebenaran) dan pilih Benarkan.',
    guideAndroidNotifExtra:
      'Pemberitahuan Skrin Android: Buka Tetapan Telefon -> Aplikasi -> Chrome (atau Duluin) -> Pemberitahuan -> Aktifkan Tunjuk Pemberitahuan, Pop-up & Skrin Kunci.',
    guideIosSafari:
      'Buka Tetapan iPhone -> Safari (atau Duluin) -> Lokasi / Pemberitahuan, pilih Benarkan, lalu kembali ke sini.',
    guideDesktopChrome:
      'Klik ikon tetapan di bar alamat pelayar (atau salin pautan tetapan laman), tukar kepada Benarkan, lalu semak semula.',
    guideDesktopOther:
      'Buka Tetapan Pelayar -> Privasi & Keselamatan -> Kebenaran Laman, tukar kepada Benarkan, lalu ketik Semak Semula.',
    readyBannerToast: 'Semua kebenaran telefon telah diaktifkan!',
    actionPhoneNotifSettings: 'Tetapan Telefon',
    diagSectionTitle: 'Diagnostik & Ujian Pemberitahuan Push',
    diagPermissionLabel: 'Kebenaran Pemberitahuan',
    diagServiceWorkerLabel: 'Service Worker',
    diagFcmTokenLabel: 'Token FCM',
    diagSwActive: 'Aktif',
    diagSwInstalling: 'Memasang',
    diagSwMissing: 'Belum aktif',
    diagSwUnsupported: 'Tidak disokong',
    diagTokenMissing: 'Belum didaftarkan',
    diagTestFlow1Btn: 'Uji Pemberitahuan (Sprinter)',
    diagTestFlow2Btn: 'Uji Pemberitahuan (Pengguna)',
    diagTestingBtn: 'Menghantar...',
    diagTestSent: (title) => `Pemberitahuan ujian dihantar: "${title}"`,
    diagTestNeedPerm: 'Benarkan pemberitahuan telefon dahulu sebelum menjalankan ujian.',
    hideDoneBtn: 'Sudah Diatur · Sembunyikan',
  },
};
