import type { AppLanguage } from '../types';

export const PORTALS_DICT: Record<string, Record<AppLanguage, string>> = {
  'staff.loginTitle': {
    id: 'Menu Pegawai & Owner', en: 'Staff & Owner Portal', de: 'Personal- & Inhaberportal', vi: 'Cổng Nhân viên & Chủ shop', tl: 'Portal ng Staff at Owner',
    ko: '직원 및 점주 포털', ja: 'スタッフ・オーナーポータル', ar: 'بوابة الموظفين والمالك', zh: '员工与店主后台登录', pt: 'Portal de Equipa e Proprietário', ms: 'Menu Kakitangan & Pemilik',
  },
  'staff.loginSub': {
    id: 'Masukkan User ID dan Password pegawai atau Owner toko untuk mengelola katalog, orderan, dan laporan.',
    en: 'Enter your store Staff or Owner User ID & Password to manage catalog, orders, and reports.',
    de: 'Geben Sie Benutzer-ID und Passwort ein, um Katalog, Bestellungen und Berichte zu verwalten.',
    vi: 'Nhập ID và mật khẩu nhân viên hoặc chủ cửa hàng để quản lý danh mục, đơn hàng và báo cáo.',
    tl: 'Ilagay ang User ID at Password ng Staff o Owner para pamahalaan ang katalogo, order, at ulat.',
    ko: '직원 또는 점주 계정으로 로그인하여 카탈로그, 주문 및 리포트를 관리하세요.',
    ja: 'スタッフまたはオーナーのID・パスワードを入力して、カタログ・注文・レポートを管理します。',
    ar: 'أدخل معرف المستخدم وكلمة المرور لإدارة الكتالوج والطلبات والتقارير.',
    zh: '请输入门店员工或店主账号密码，以管理商品目录、订单与经营报表。',
    pt: 'Introduza o ID e palavra-passe da equipa ou proprietário.',
    ms: 'Masukkan ID Pengguna dan Kata Laluan kakitangan atau pemilik kedai.',
  },
  'staff.loginBtn': {
    id: 'Masuk Portal Pegawai', en: 'Enter Staff Portal', de: 'Portal öffnen', vi: 'Vào cổng nhân viên', tl: 'Pumasok sa Portal',
    ko: '포털 입장', ja: 'ポータルに入る', ar: 'دخول البوابة', zh: '进入员工后台', pt: 'Entrar no Portal', ms: 'Masuk Portal Kakitangan',
  },
  'staff.verifying': {
    id: 'Memverifikasi...', en: 'Verifying...', de: 'Wird überprüft...', vi: 'Đang xác minh...', tl: 'Bine-verify...',
    ko: '확인 중...', ja: '確認中...', ar: 'جارٍ التحقق...', zh: '正在验证...', pt: 'A verificar...', ms: 'Mengesahkan...',
  },
  'staff.portalTitle': {
    id: 'Portal Pegawai & Pengelolaan Toko', en: 'Staff & Store Management Portal', de: 'Shop-Verwaltungsportal', vi: 'Cổng quản lý cửa hàng', tl: 'Portal ng Pamamahala ng Tindahan',
    ko: '매장 및 직원 관리 포털', ja: '店舗・スタッフ管理ポータル', ar: 'بوابة إدارة المتجر والموظفين', zh: '门店运营与员工管理后台', pt: 'Portal de Gestão da Loja', ms: 'Portal Kakitangan & Pengurusan Kedai',
  },
  'staff.tabProducts': {
    id: 'Katalog', en: 'Catalog', de: 'Katalog', vi: 'Danh mục', tl: 'Katalogo',
    ko: '카탈로그', ja: 'カタログ', ar: 'الكتالوج', zh: '商品目录', pt: 'Catálogo', ms: 'Katalog',
  },
  'staff.tabInventory': {
    id: 'Harga & Diskon', en: 'Prices & Stock', de: 'Preise & Bestand', vi: 'Giá & Tồn kho', tl: 'Presyo at Stock',
    ko: '가격 및 재고', ja: '価格・在庫', ar: 'الأسعار والمخزون', zh: '价格与库存', pt: 'Preços e Stock', ms: 'Harga & Stok',
  },
  'staff.tabOrders': {
    id: 'Orderan', en: 'Orders', de: 'Bestellungen', vi: 'Đơn hàng', tl: 'Mga Order',
    ko: '주문', ja: '注文', ar: 'الطلبات', zh: '待处理订单', pt: 'Pedidos', ms: 'Pesanan',
  },
  'staff.tabHistory': {
    id: 'Riwayat Order', en: 'Order History', de: 'Bestellverlauf', vi: 'Lịch sử đơn', tl: 'Kasaysayan ng Order',
    ko: '주문 내역', ja: '注文履歴', ar: 'سجل الطلبات', zh: '历史订单', pt: 'Histórico', ms: 'Sejarah Pesanan',
  },
  'staff.tabOwner': {
    id: 'Menu Owner', en: 'Owner Menu', de: 'Inhaber-Menü', vi: 'Menu Chủ shop', tl: 'Menu ng Owner',
    ko: '점주 메뉴', ja: 'オーナーメニュー', ar: 'قائمة المالك', zh: '店主后台', pt: 'Menu Proprietário', ms: 'Menu Pemilik',
  },
  'staff.tabCustomize': {
    id: 'Tema & Latar', en: 'Theme & Backdrop', de: 'Design & Hintergrund', vi: 'Giao diện & Nền', tl: 'Tema at Background',
    ko: '테마 및 배경', ja: 'テーマ・背景', ar: 'المظهر والخلفية', zh: '主题背景', pt: 'Tema e Fundo', ms: 'Tema & Latar',
  },
  'staff.addProductBtn': {
    id: '+ Tambah Produk Baru', en: '+ Add New Product', de: '+ Neues Produkt', vi: '+ Thêm sản phẩm mới', tl: '+ Magdagdag ng Produkto',
    ko: '+ 새 상품 추가', ja: '+ 新商品を追加', ar: '+ إضافة منتج جديد', zh: '+ 新增商品', pt: '+ Adicionar Produto', ms: '+ Tambah Produk Baharu',
  },
  'staff.switchConsumer': {
    id: 'Mode Konsumen', en: 'Consumer View', de: 'Kundenansicht', vi: 'Chế độ khách hàng', tl: 'View ng Mamimili',
    ko: '소비자 보기', ja: 'お客様画面へ', ar: 'وضع المستهلك', zh: '切换顾客端', pt: 'Modo Cliente', ms: 'Mod Pelanggan',
  },
  'staff.logoutOwner': {
    id: 'Kunci / Keluar Owner', en: 'Lock Owner Mode', de: 'Inhabermodus sperren', vi: 'Khóa quyền chủ shop', tl: 'I-lock ang Owner Mode',
    ko: '점주 모드 잠금', ja: 'オーナーモードをロック', ar: 'قفل وضع المالك', zh: '退出店主权限', pt: 'Bloquear Proprietário', ms: 'Kunci / Keluar Pemilik',
  },
  'staff.refreshData': {
    id: 'Segarkan Data', en: 'Refresh Data', de: 'Daten aktualisieren', vi: 'Làm mới dữ liệu', tl: 'I-refresh ang Datos',
    ko: '데이터 새로고침', ja: 'データを更新', ar: 'تحديث البيانات', zh: '刷新数据', pt: 'Atualizar Dados', ms: 'Segar Semula Data',
  },

  'printer.title': {
    id: 'Printer Thermal Bluetooth', en: 'Bluetooth Thermal Printer', de: 'Bluetooth-Thermodrucker', vi: 'Máy in nhiệt Bluetooth', tl: 'Bluetooth Thermal Printer',
    ko: '블루투스 감열식 프린터', ja: 'Bluetoothサーマルプリンター', ar: 'طابعة حرارية بلوتوث', zh: '蓝牙热敏小票打印机', pt: 'Impressora Térmica Bluetooth', ms: 'Pencetak Termal Bluetooth',
  },
  'printer.connected': {
    id: 'Terhubung: {{name}}', en: 'Connected: {{name}}', de: 'Verbunden: {{name}}', vi: 'Đã kết nối: {{name}}', tl: 'Nakakonekta: {{name}}',
    ko: '연결됨: {{name}}', ja: '接続済み: {{name}}', ar: 'متصل: {{name}}', zh: '已连接：{{name}}', pt: 'Ligada: {{name}}', ms: 'Disambungkan: {{name}}',
  },
  'printer.disconnected': {
    id: 'Belum terhubung ke printer', en: 'No printer connected', de: 'Kein Drucker verbunden', vi: 'Chưa kết nối máy in', tl: 'Walang nakakonektang printer',
    ko: '연결된 프린터 없음', ja: 'プリンター未接続', ar: 'لا توجد طابعة متصلة', zh: '尚未连接打印机', pt: 'Nenhuma impressora ligada', ms: 'Belum disambungkan ke pencetak',
  },
  'printer.connectBtn': {
    id: 'Hubungkan Printer', en: 'Connect Printer', de: 'Drucker verbinden', vi: 'Kết nối máy in', tl: 'Ikonekta ang Printer',
    ko: '프린터 연결', ja: 'プリンター接続', ar: 'توصيل الطابعة', zh: '连接打印机', pt: 'Ligar Impressora', ms: 'Sambungkan Pencetak',
  },
  'printer.connectingBtn': {
    id: 'Menghubungkan...', en: 'Connecting...', de: 'Verbinde...', vi: 'Đang kết nối...', tl: 'Kumokonekta...',
    ko: '연결 중...', ja: '接続中...', ar: 'جارٍ التوصيل...', zh: '连接中...', pt: 'A ligar...', ms: 'Menyambungkan...',
  },
  'printer.disconnectBtn': {
    id: 'Putuskan', en: 'Disconnect', de: 'Trennen', vi: 'Ngắt kết nối', tl: 'Idiskonekta',
    ko: '연결 해제', ja: '切断', ar: 'قطع الاتصال', zh: '断开连接', pt: 'Desligar', ms: 'Putuskan',
  },
  'printer.testBtn': {
    id: 'Tes Cetak Struk', en: 'Test Print Receipt', de: 'Testdruck', vi: 'In thử hóa đơn', tl: 'Test Print ng Resibo',
    ko: '테스트 영수증 출력', ja: 'テスト印刷', ar: 'طباعة تجريبية', zh: '打印测试小票', pt: 'Testar Impressão', ms: 'Uji Cetak Resit',
  },
  'printer.paperWidth': {
    id: 'Lebar Kertas:', en: 'Paper Width:', de: 'Papierbreite:', vi: 'Khổ giấy:', tl: 'Lapad ng Papel:',
    ko: '용지 너비:', ja: '用紙幅:', ar: 'عرض الورق:', zh: '纸张宽度：', pt: 'Largura do Papel:', ms: 'Lebar Kertas:',
  },

  'orders.incomingTitle': {
    id: 'Orderan Konsumen Masuk', en: 'Incoming Consumer Orders', de: 'Eingehende Bestellungen', vi: 'Đơn hàng mới', tl: 'Mga Paparating na Order',
    ko: '들어온 주문', ja: '受信した注文', ar: 'الطلبات الواردة', zh: '顾客新订单列表', pt: 'Pedidos Recebidos', ms: 'Pesanan Pelanggan Masuk',
  },
  'orders.incomingEmpty': {
    id: 'Belum ada orderan baru masuk saat ini.', en: 'No incoming orders at the moment.', de: 'Derzeit keine neuen Bestellungen.', vi: 'Hiện chưa có đơn hàng mới nào.', tl: 'Wala pang bagong order sa ngayon.',
    ko: '현재 들어온 새 주문이 없습니다.', ja: '現在新しい注文はありません。', ar: 'لا توجد طلبات جديدة حاليًا.', zh: '当前暂无新订单。', pt: 'Nenhum pedido recebido de momento.', ms: 'Tiada pesanan baharu masuk buat masa ini.',
  },
  'orders.historyTitle': {
    id: 'Riwayat Penjualan & Struk', en: 'Sales History & Receipts', de: 'Verkaufsverlauf & Belege', vi: 'Lịch sử bán hàng & Hóa đơn', tl: 'Kasaysayan ng Benta at Resibo',
    ko: '판매 내역 및 영수증', ja: '売上履歴・レシート', ar: 'سجل المبيعات والإيصالات', zh: '销售历史与小票记录', pt: 'Histórico de Vendas e Recibos', ms: 'Sejarah Jualan & Resit',
  },
  'orders.historyEmpty': {
    id: 'Belum ada riwayat pesanan selesai.', en: 'No completed order history yet.', de: 'Noch keine abgeschlossenen Bestellungen.', vi: 'Chưa có lịch sử đơn hoàn tất.', tl: 'Wala pang natapos na order.',
    ko: '완료된 주문 내역이 없습니다.', ja: '完了した注文履歴はまだありません。', ar: 'لا يوجد سجل طلبات مكتملة بعد.', zh: '暂无已完成订单记录。', pt: 'Ainda não há histórico concluído.', ms: 'Belum ada sejarah pesanan selesai.',
  },
  'orders.btnPrint': {
    id: 'Cetak Struk', en: 'Print Receipt', de: 'Beleg drucken', vi: 'In hóa đơn', tl: 'I-print ang Resibo',
    ko: '영수증 인쇄', ja: 'レシート印刷', ar: 'طباعة الإيصال', zh: '打印小票', pt: 'Imprimir Recibo', ms: 'Cetak Resit',
  },
  'orders.btnDetail': {
    id: 'Detail Order', en: 'Order Details', de: 'Bestelldetails', vi: 'Chi tiết đơn', tl: 'Detalye ng Order',
    ko: '주문 상세', ja: '注文詳細', ar: 'تفاصيل الطلب', zh: '订单详情', pt: 'Ver Detalhes', ms: 'Butiran Pesanan',
  },

  'dev.portalTitle': {
    id: 'Portal Pengembang Utama', en: 'Master Developer Portal', de: 'Entwickler-Hauptportal', vi: 'Cổng nhà phát triển chính', tl: 'Pangunahing Portal ng Developer',
    ko: '마스터 개발자 포털', ja: 'マスター開発者ポータル', ar: 'بوابة المطور الرئيسية', zh: '主开发者管理中心', pt: 'Portal Principal do Programador', ms: 'Portal Pembangun Utama',
  },
  'dev.portalSub': {
    id: 'Kelola toko terdaftar, kategori usaha, iklan aplikasi, dan pembaruan APK secara gratis.',
    en: 'Manage registered stores, business categories, app ads, and APK updates.',
    de: 'Verwalten Sie registrierte Shops, Geschäftskategorien, App-Anzeigen und APK-Updates.',
    vi: 'Quản lý cửa hàng đăng ký, danh mục ngành hàng, quảng cáo và cập nhật APK.',
    tl: 'Pamahalaan ang mga nakarehistrong tindahan, kategorya, ad, at update ng APK.',
    ko: '등록된 매장, 업종 카테고리, 앱 광고 및 APK 업데이트를 관리합니다.',
    ja: '登録店舗、業種カテゴリー、アプリ広告、APKアップデートを一元管理します。',
    ar: 'أدِر المتاجر المسجلة وفئات الأنشطة التجارية وإعلانات التطبيق وتحديثات APK.',
    zh: '管理注册门店、行业分类、应用广告与APK更新。',
    pt: 'Gerir lojas, categorias, anúncios e atualizações APK.',
    ms: 'Urus kedai berdaftar, kategori perniagaan, iklan & kemas kini APK.',
  },
  'dev.logoutBtn': {
    id: 'Keluar Pengembang', en: 'Sign Out Developer', de: 'Entwickler abmelden', vi: 'Đăng xuất', tl: 'Mag-logout',
    ko: '개발자 로그아웃', ja: '開発者ログアウト', ar: 'خروج المطور', zh: '退出开发者后台', pt: 'Sair do Programador', ms: 'Log Keluar Pembangun',
  },
  'dev.btnApkConfig': {
    id: 'Pengaturan Update APK', en: 'APK Update Settings', de: 'APK-Update-Einstellungen', vi: 'Cài đặt cập nhật APK', tl: 'Mga Setting ng Update ng APK',
    ko: 'APK 업데이트 설정', ja: 'APKアップデート設定', ar: 'إعدادات تحديث APK', zh: 'APK 版本更新设置', pt: 'Configurar Atualização APK', ms: 'Tetapan Kemas Kini APK',
  },

  'ads.title': {
    id: 'Pengelola Iklan Video & Banner', en: 'Video & Banner Ad Manager', de: 'Video- & Banner-Anzeigenverwaltung', vi: 'Quản lý quảng cáo Video & Biểu ngữ', tl: 'Tagapamahala ng Video at Banner Ad',
    ko: '동영상 및 배너 광고 관리', ja: '動画・バナー広告マネージャー', ar: 'إدارة إعلانات الفيديو والبانر', zh: '视频与横幅广告管理', pt: 'Gestor de Anúncios em Vídeo e Banner', ms: 'Pengurus Iklan Video & Sepanduk',
  },
  'ads.bannerSection': {
    id: 'Slot Iklan Banner Gambar', en: 'Banner Image Ad Slots', de: 'Bildbanner-Werbeplätze', vi: 'Vị trí biểu ngữ hình ảnh', tl: 'Mga Slot ng Banner Image Ad',
    ko: '배너 이미지 광고 슬롯', ja: 'バナー画像広告枠', ar: 'مساحات إعلانات البانر', zh: '横幅图片广告位', pt: 'Banners Publicitários', ms: 'Slot Iklan Sepanduk Gambar',
  },
  'ads.videoSection': {
    id: 'Slot Iklan Video Layar Penuh', en: 'Full-Screen Video Ad Slots', de: 'Vollbild-Videoanzeigen', vi: 'Vị trí quảng cáo video toàn màn hình', tl: 'Mga Slot ng Full-Screen Video Ad',
    ko: '전체 화면 동영상 광고 슬롯', ja: '全画面動画広告枠', ar: 'مساحات إعلانات الفيديو بملء الشاشة', zh: '全屏视频广告位', pt: 'Anúncios em Vídeo', ms: 'Slot Iklan Video Skrin Penuh',
  },
  'ads.saveBtn': {
    id: 'Simpan Konfigurasi Iklan', en: 'Save Ad Configuration', de: 'Anzeigeneinstellungen speichern', vi: 'Lưu cấu hình quảng cáo', tl: 'I-save ang Configuration ng Ad',
    ko: '광고 설정 저장', ja: '広告設定を保存', ar: 'حفظ إعدادات الإعلان', zh: '保存广告配置', pt: 'Guardar Configuração de Anúncios', ms: 'Simpan Konfigurasi Iklan',
  },
};
