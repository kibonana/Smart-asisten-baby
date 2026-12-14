import type { AppLanguage } from '../types';

export interface CategoryTranslation {
  name: string;
  subtitle: string;
}

export const CATEGORY_TRANSLATIONS: Record<string, Record<AppLanguage, CategoryTranslation>> = {};

export const PRIORITY_TRANSLATIONS: Record<string, Record<AppLanguage, string>> = {
  'harga-hemat': {
    id: 'Harga Hemat',
    en: 'Best Value',
    de: 'Bester Preis',
    vi: 'Giá tiết kiệm',
    tl: 'Pinakatipid',
    ko: '실속 가격',
    ja: 'お得価格',
    ar: 'أفضل قيمة',
    zh: '高性价比',
    pt: 'Melhor Preço',
    ms: 'Harga Jimat',
  },
  'kualitas-terbaik': {
    id: 'Kualitas Terbaik',
    en: 'Top Quality',
    de: 'Top-Qualität',
    vi: 'Chất lượng cao',
    tl: 'Pinakamataas na Kalidad',
    ko: '최고 품질',
    ja: '高品質',
    ar: 'أفضل جودة',
    zh: '优质选品',
    pt: 'Melhor Qualidade',
    ms: 'Kualiti Terbaik',
  },
  'siap-ambil': {
    id: 'Siap Ambil Cepat',
    en: 'Fast Pickup',
    de: 'Schnelle Abholung',
    vi: 'Nhận hàng nhanh',
    tl: 'Mabilis na Pickup',
    ko: '빠른 픽업',
    ja: 'スピード受取',
    ar: 'استلام سريع',
    zh: '快速自提',
    pt: 'Levantamento Rápido',
    ms: 'Sedia Diambil Pantas',
  },
  'mudah-dicari': {
    id: 'Produk Terlengkap',
    en: 'Complete Selection',
    de: 'Volle Auswahl',
    vi: 'Đầy đủ sản phẩm',
    tl: 'Kumpletong Produkto',
    ko: '다양한 상품',
    ja: '豊富な品揃え',
    ar: 'تشكيلة متكاملة',
    zh: '品类齐全',
    pt: 'Variedade Completa',
    ms: 'Produk Terlengkap',
  },
  'ukuran-ekonomis': {
    id: 'Ukuran Ekonomis',
    en: 'Economy Size',
    de: 'Spargröße',
    vi: 'Cỡ tiết kiệm',
    tl: 'Sulit na Sukat',
    ko: '대용량 실속',
    ja: 'お徳用サイズ',
    ar: 'حجم اقتصادي',
    zh: '实惠大包装',
    pt: 'Tamanho Económico',
    ms: 'Saiz Jimat',
  },
};

export const TIER_TRANSLATIONS: Record<
  'GOLD' | 'PLATINUM' | 'PREMIUM',
  Record<AppLanguage, { label: string; tag: string }>
> = {
  GOLD: {
    id: { label: 'Gold', tag: 'Pilihan Ekonomis' },
    en: { label: 'Gold', tag: 'Budget Choice' },
    de: { label: 'Gold', tag: 'Sparwahl' },
    vi: { label: 'Gold', tag: 'Tiết kiệm' },
    tl: { label: 'Gold', tag: 'Abot-kaya' },
    ko: { label: 'Gold', tag: '실속 선택' },
    ja: { label: 'Gold', tag: 'お値打ち' },
    ar: { label: 'ذهبي', tag: 'خيار اقتصادي' },
    zh: { label: 'Gold 实惠版', tag: '经济实惠' },
    pt: { label: 'Gold', tag: 'Opção Económica' },
    ms: { label: 'Gold', tag: 'Pilihan Jimat' },
  },
  PLATINUM: {
    id: { label: 'Platinum', tag: 'Menengah Seimbang' },
    en: { label: 'Platinum', tag: 'Balanced Choice' },
    de: { label: 'Platinum', tag: 'Ausgewogen' },
    vi: { label: 'Platinum', tag: 'Cân bằng' },
    tl: { label: 'Platinum', tag: 'Balanse' },
    ko: { label: 'Platinum', tag: '균형 선택' },
    ja: { label: 'Platinum', tag: 'バランス良' },
    ar: { label: 'بلاتينيوم', tag: 'خيار متوازن' },
    zh: { label: 'Platinum 优选版', tag: '均衡优选' },
    pt: { label: 'Platinum', tag: 'Equilibrado' },
    ms: { label: 'Platinum', tag: 'Pertengahan Seimbang' },
  },
  PREMIUM: {
    id: { label: 'Premium', tag: 'Kualitas Tertinggi' },
    en: { label: 'Premium', tag: 'Flagship Quality' },
    de: { label: 'Premium', tag: 'Höchste Qualität' },
    vi: { label: 'Premium', tag: 'Chất lượng cao nhất' },
    tl: { label: 'Premium', tag: 'Pinakamahusay' },
    ko: { label: 'Premium', tag: '프리미엄 품질' },
    ja: { label: 'Premium', tag: '最高品質' },
    ar: { label: 'بريميوم', tag: 'أعلى جودة' },
    zh: { label: 'Premium 旗舰版', tag: '高端品质' },
    pt: { label: 'Premium', tag: 'Qualidade Superior' },
    ms: { label: 'Premium', tag: 'Kualiti Tertinggi' },
  },
};

export const COMMON_DICT: Record<string, Record<AppLanguage, string>> = {
  'app.name': {
    id: 'Duluin', en: 'Duluin', de: 'Duluin', vi: 'Duluin', tl: 'Duluin',
    ko: 'Duluin', ja: 'Duluin', ar: 'Duluin', zh: 'Duluin', pt: 'Duluin', ms: 'Duluin',
  },
  'app.shortName': {
    id: 'Duluin', en: 'Duluin', de: 'Duluin', vi: 'Duluin', tl: 'Duluin',
    ko: 'Duluin', ja: 'Duluin', ar: 'Duluin', zh: 'Duluin', pt: 'Duluin', ms: 'Duluin',
  },
  'app.subtitleTag': {
    id: 'Jalur prioritas belanja harian mu',
    en: 'Your daily shopping priority lane',
    de: 'Deine Prioritätsspur für den täglichen Einkauf',
    vi: 'Làn ưu tiên mua sắm hằng ngày của bạn',
    tl: 'Ang iyong priority lane sa araw-araw na pamimili',
    ko: '매일 장보기를 위한 우선 패스트트랙',
    ja: '毎日の買い物を優先レーンでスマートに',
    ar: 'مسار الأولوية لتسوقك اليومي',
    zh: '您的日常优先购物通道',
    pt: 'A sua via prioritária de compras diárias',
    ms: 'Laluan keutamaan belanja harian anda',
  },
  'common.close': {
    id: 'Tutup', en: 'Close', de: 'Schließen', vi: 'Đóng', tl: 'Isara',
    ko: '닫기', ja: '閉じる', ar: 'إغلاق', zh: '关闭', pt: 'Fechar', ms: 'Tutup',
  },
  'common.cancel': {
    id: 'Batal', en: 'Cancel', de: 'Abbrechen', vi: 'Hủy', tl: 'Kanselahin',
    ko: '취소', ja: 'キャンセル', ar: 'إلغاء', zh: '取消', pt: 'Cancelar', ms: 'Batal',
  },
  'common.save': {
    id: 'Simpan', en: 'Save', de: 'Speichern', vi: 'Lưu', tl: 'I-save',
    ko: '저장', ja: '保存', ar: 'حفظ', zh: '保存', pt: 'Guardar', ms: 'Simpan',
  },
  'common.saving': {
    id: 'Menyimpan...', en: 'Saving...', de: 'Wird gespeichert...', vi: 'Đang lưu...', tl: 'Sine-save...',
    ko: '저장 중...', ja: '保存中...', ar: 'جارٍ الحفظ...', zh: '保存中...', pt: 'A guardar...', ms: 'Menyimpan...',
  },
  'common.delete': {
    id: 'Hapus', en: 'Delete', de: 'Löschen', vi: 'Xóa', tl: 'Tanggalin',
    ko: '삭제', ja: '削除', ar: 'حذف', zh: '删除', pt: 'Eliminar', ms: 'Padam',
  },
  'common.edit': {
    id: 'Edit', en: 'Edit', de: 'Bearbeiten', vi: 'Chỉnh sửa', tl: 'I-edit',
    ko: '수정', ja: '編集', ar: 'تعديل', zh: '编辑', pt: 'Editar', ms: 'Edit',
  },
  'common.loading': {
    id: 'Memuat...', en: 'Loading...', de: 'Wird geladen...', vi: 'Đang tải...', tl: 'Naglo-load...',
    ko: '불러오는 중...', ja: '読み込み中...', ar: 'جارٍ التحميل...', zh: '加载中...', pt: 'A carregar...', ms: 'Memuatkan...',
  },
  'common.refresh': {
    id: 'Muat Ulang', en: 'Refresh', de: 'Aktualisieren', vi: 'Tải lại', tl: 'I-refresh',
    ko: '새로고침', ja: '更新', ar: 'تحديث', zh: '刷新', pt: 'Atualizar', ms: 'Muat Semula',
  },
  'common.back': {
    id: 'Kembali', en: 'Back', de: 'Zurück', vi: 'Quay lại', tl: 'Bumalik',
    ko: '뒤로', ja: '戻る', ar: 'رجوع', zh: '返回', pt: 'Voltar', ms: 'Kembali',
  },
  'common.search': {
    id: 'Cari', en: 'Search', de: 'Suchen', vi: 'Tìm kiếm', tl: 'Hanapin',
    ko: '검색', ja: '検索', ar: 'بحث', zh: '搜索', pt: 'Pesquisar', ms: 'Cari',
  },
  'common.active': {
    id: 'Aktif', en: 'Active', de: 'Aktiv', vi: 'Đang bật', tl: 'Aktibo',
    ko: '활성', ja: '有効', ar: 'نشط', zh: '启用', pt: 'Ativo', ms: 'Aktif',
  },
  'common.inactive': {
    id: 'Nonaktif', en: 'Inactive', de: 'Inaktiv', vi: 'Đã tắt', tl: 'Hindi aktibo',
    ko: '비활성', ja: '無効', ar: 'غير نشط', zh: '停用', pt: 'Inativo', ms: 'Tidak Aktif',
  },
  'common.yes': {
    id: 'Ya', en: 'Yes', de: 'Ja', vi: 'Có', tl: 'Oo',
    ko: '예', ja: 'はい', ar: 'نعم', zh: '是', pt: 'Sim', ms: 'Ya',
  },
  'common.no': {
    id: 'Tidak', en: 'No', de: 'Nein', vi: 'Không', tl: 'Hindi',
    ko: '아니오', ja: 'いいえ', ar: 'لا', zh: '否', pt: 'Não', ms: 'Tidak',
  },
  'common.show': {
    id: 'Tampilkan', en: 'Show', de: 'Anzeigen', vi: 'Hiện', tl: 'Ipakita',
    ko: '표시', ja: '表示', ar: 'إظهار', zh: '显示', pt: 'Mostrar', ms: 'Papar',
  },
  'common.hide': {
    id: 'Sembunyikan', en: 'Hide', de: 'Ausblenden', vi: 'Ẩn', tl: 'Itago',
    ko: '숨기기', ja: '非表示', ar: 'إخفاء', zh: '隐藏', pt: 'Ocultar', ms: 'Sembunyi',
  },
  'common.products': {
    id: 'produk', en: 'products', de: 'Produkte', vi: 'sản phẩm', tl: 'mga produkto',
    ko: '개 상품', ja: '点の商品', ar: 'منتجات', zh: '款商品', pt: 'produtos', ms: 'produk',
  },
  'common.items': {
    id: 'item', en: 'items', de: 'Artikel', vi: 'món', tl: 'item',
    ko: '개', ja: '点', ar: 'عناصر', zh: '件', pt: 'itens', ms: 'item',
  },
  'common.stock': {
    id: 'Stok', en: 'Stock', de: 'Bestand', vi: 'Tồn kho', tl: 'Stock',
    ko: '재고', ja: '在庫', ar: 'المخزون', zh: '库存', pt: 'Stock', ms: 'Stok',
  },
  'common.all': {
    id: 'Semua', en: 'All', de: 'Alle', vi: 'Tất cả', tl: 'Lahat',
    ko: '전체', ja: 'すべて', ar: 'الكل', zh: '全部', pt: 'Todos', ms: 'Semua',
  },
  'common.none': {
    id: 'Tanpa', en: 'None', de: 'Keine', vi: 'Không có', tl: 'Wala',
    ko: '없음', ja: 'なし', ar: 'بدون', zh: '无', pt: 'Nenhum', ms: 'Tiada',
  },
  'common.or': {
    id: 'atau', en: 'or', de: 'oder', vi: 'hoặc', tl: 'o',
    ko: '또는', ja: 'または', ar: 'أو', zh: '或', pt: 'ou', ms: 'atau',
  },
  'common.optional': {
    id: 'Opsional', en: 'Optional', de: 'Optional', vi: 'Tùy chọn', tl: 'Opsyonal',
    ko: '선택', ja: '任意', ar: 'اختياري', zh: '选填', pt: 'Opcional', ms: 'Pilihan',
  },

  'lang.selectLabel': {
    id: 'Pilih Bahasa Aplikasi',
    en: 'Select App Language',
    de: 'App-Sprache wählen',
    vi: 'Chọn ngôn ngữ ứng dụng',
    tl: 'Pumili ng Wika ng App',
    ko: '앱 언어 선택',
    ja: 'アプリの言語を選択',
    ar: 'اختر لغة التطبيق',
    zh: '选择应用语言',
    pt: 'Selecionar Idioma da Aplicação',
    ms: 'Pilih Bahasa Aplikasi',
  },
  'lang.menuTitle': {
    id: 'Pilih Bahasa',
    en: 'Select Language',
    de: 'Sprache wählen',
    vi: 'Chọn ngôn ngữ',
    tl: 'Piliin ang Wika',
    ko: '언어 선택',
    ja: '言語を選択',
    ar: 'اختر اللغة',
    zh: '语言 / Language',
    pt: 'Idioma',
    ms: 'Pilih Bahasa',
  },

  'login.heroHeadline': {
    id: 'Masuk Duluin', en: 'Sign In to Duluin', de: 'Bei Duluin anmelden', vi: 'Đăng nhập Duluin', tl: 'Mag-sign in sa Duluin',
    ko: 'Duluin 로그인', ja: 'Duluin にログイン', ar: 'تسجيل الدخول إلى Duluin', zh: '登录 Duluin', pt: 'Entrar no Duluin', ms: 'Log Masuk Duluin',
  },
  'login.heroSub': {
    id: 'Jalur prioritas belanja harian mu',
    en: 'Your daily shopping priority lane',
    de: 'Deine Prioritätsspur für den täglichen Einkauf',
    vi: 'Làn ưu tiên mua sắm hằng ngày của bạn',
    tl: 'Ang iyong priority lane sa araw-araw na pamimili',
    ko: '매일 장보기를 위한 우선 패스트트랙',
    ja: '毎日の買い物を優先レーンでスマートに',
    ar: 'مسار الأولوية لتسوقك اليومي',
    zh: '您的日常优先购物通道',
    pt: 'A sua via prioritária de compras diárias',
    ms: 'Laluan keutamaan belanja harian anda',
  },
  'login.offlineNotice': {
    id: 'Anda sedang offline. Login akun membutuhkan koneksi internet yang stabil.',
    en: 'You are currently offline. Signing in requires a stable internet connection.',
    de: 'Sie sind derzeit offline. Für die Anmeldung ist eine stabile Internetverbindung erforderlich.',
    vi: 'Bạn đang ngoại tuyến. Đăng nhập tài khoản cần kết nối internet ổn định.',
    tl: 'Offline ka ngayon. Kailangan ng matatag na internet para mag-login.',
    ko: '현재 오프라인 상태입니다. 로그인하려면 안정적인 인터넷 연결이 필요합니다.',
    ja: '現在オフラインです。ログインには安定したインターネット接続が必要です。',
    ar: 'أنت غير متصل بالإنترنت حاليًا. يتطلب تسجيل الدخول اتصالًا مستقرًا بالإنترنت.',
    zh: '当前处于离线状态。账号登录需要稳定的网络连接。',
    pt: 'Está atualmente offline. Iniciar sessão requer ligação estável à internet.',
    ms: 'Anda sedang luar talian. Log masuk memerlukan sambungan internet yang stabil.',
  },
  'login.userIdLabel': {
    id: 'User ID', en: 'User ID', de: 'Benutzer-ID', vi: 'ID người dùng', tl: 'User ID',
    ko: '사용자 ID', ja: 'ユーザーID', ar: 'معرف المستخدم', zh: '账号 ID / User ID', pt: 'ID de Utilizador', ms: 'ID Pengguna',
  },
  'login.userIdPlaceholder': {
    id: 'Masukkan User ID Anda', en: 'Enter your User ID', de: 'Benutzer-ID eingeben', vi: 'Nhập ID người dùng', tl: 'Ilagay ang iyong User ID',
    ko: '사용자 ID를 입력하세요', ja: 'ユーザーIDを入力してください', ar: 'أدخل معرف المستخدم الخاص بك', zh: '请输入您的 User ID', pt: 'Introduza o seu ID de Utilizador', ms: 'Masukkan ID Pengguna anda',
  },
  'login.passwordLabel': {
    id: 'Password', en: 'Password', de: 'Passwort', vi: 'Mật khẩu', tl: 'Password',
    ko: '비밀번호', ja: 'パスワード', ar: 'كلمة المرور', zh: '登录密码', pt: 'Palavra-passe', ms: 'Kata Laluan',
  },
  'login.passwordPlaceholder': {
    id: 'Masukkan Password Anda', en: 'Enter your password', de: 'Passwort eingeben', vi: 'Nhập mật khẩu của bạn', tl: 'Ilagay ang iyong password',
    ko: '비밀번호를 입력하세요', ja: 'パスワードを入力してください', ar: 'أدخل كلمة المرور الخاصة بك', zh: '请输入您的密码', pt: 'Introduza a sua palavra-passe', ms: 'Masukkan kata laluan anda',
  },
  'login.showPassword': {
    id: 'Tampilkan password', en: 'Show password', de: 'Passwort anzeigen', vi: 'Hiện mật khẩu', tl: 'Ipakita ang password',
    ko: '비밀번호 표시', ja: 'パスワードを表示', ar: 'إظهار كلمة المرور', zh: '显示密码', pt: 'Mostrar palavra-passe', ms: 'Papar kata laluan',
  },
  'login.hidePassword': {
    id: 'Sembunyikan password', en: 'Hide password', de: 'Passwort ausblenden', vi: 'Ẩn mật khẩu', tl: 'Itago ang password',
    ko: '비밀번호 숨기기', ja: 'パスワードを隠す', ar: 'إخفاء كلمة المرور', zh: '隐藏密码', pt: 'Ocultar palavra-passe', ms: 'Sembunyi kata laluan',
  },
  'login.submitBtn': {
    id: 'Masuk', en: 'Sign In', de: 'Anmelden', vi: 'Đăng nhập', tl: 'Mag-sign in',
    ko: '로그인', ja: 'ログイン', ar: 'تسجيل الدخول', zh: '登录', pt: 'Entrar', ms: 'Masuk',
  },
  'login.verifying': {
    id: 'Memverifikasi...', en: 'Verifying...', de: 'Wird überprüft...', vi: 'Đang xác minh...', tl: 'Bine-verify...',
    ko: '확인 중...', ja: '確認中...', ar: 'جارٍ التحقق...', zh: '正在验证...', pt: 'A verificar...', ms: 'Mengesahkan...',
  },
  'login.errMissingCreds': {
    id: 'Silakan masukkan User ID dan Password.', en: 'Please enter both User ID and Password.', de: 'Bitte geben Sie Benutzer-ID und Passwort ein.', vi: 'Vui lòng nhập ID người dùng và mật khẩu.', tl: 'Ilagay ang User ID at Password.',
    ko: '사용자 ID와 비밀번호를 입력해 주세요.', ja: 'ユーザーIDとパスワードを入力してください。', ar: 'يرجى إدخال معرف المستخدم وكلمة المرور.', zh: '请输入账号 ID 和密码。', pt: 'Por favor, introduza o ID e a Palavra-passe.', ms: 'Sila masukkan ID Pengguna dan Kata Laluan.',
  },
  'login.errOffline': {
    id: 'Tidak dapat login saat offline. Periksa koneksi internet Anda lalu coba lagi.', en: 'Unable to sign in while offline.', de: 'Anmeldung im Offline-Modus nicht möglich.', vi: 'Không thể đăng nhập khi ngoại tuyến.', tl: 'Hindi makapag-login habang offline.',
    ko: '오프라인 상태에서는 로그인할 수 없습니다.', ja: 'オフライン中はログインできません。', ar: 'يتعذر تسجيل الدخول أثناء عدم الاتصال بالإنترنت.', zh: '离线时无法登录，请检查网络后重试。', pt: 'Não é possível iniciar sessão offline.', ms: 'Tidak dapat log masuk semasa luar talian.',
  },
  'login.errInvalidCreds': {
    id: 'User ID atau Password tidak sesuai.', en: 'Incorrect User ID or Password.', de: 'Benutzer-ID oder Passwort ist falsch.', vi: 'ID người dùng hoặc mật khẩu không đúng.', tl: 'Mali ang User ID o Password.',
    ko: '사용자 ID 또는 비밀번호가 올바르지 않습니다.', ja: 'ユーザーIDまたはパスワードが正しくありません。', ar: 'معرف المستخدم أو كلمة المرور غير صحيحة.', zh: '账号 ID 或密码不正确。', pt: 'ID ou Palavra-passe incorretos.', ms: 'ID Pengguna atau Kata Laluan tidak sepadan.',
  },
  'login.errGeneric': {
    id: 'Terjadi kesalahan saat masuk. Coba lagi.', en: 'An error occurred while signing in.', de: 'Bei der Anmeldung ist ein Fehler aufgetreten.', vi: 'Đã xảy ra lỗi khi đăng nhập.', tl: 'May naganap na error habang nagla-login.',
    ko: '로그인 중 오류가 발생했습니다.', ja: 'ログイン中にエラーが発生しました。', ar: 'حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.', zh: '登录时发生错误，请重试。', pt: 'Ocorreu um erro ao iniciar sessão.', ms: 'Ralat berlaku semasa log masuk.',
  },

  'app.barcodeLoading': {
    id: 'Menyiapkan Katalog Toko...', en: 'Loading Store Catalog...', de: 'Laden-Katalog wird geladen...', vi: 'Đang tải danh mục cửa hàng...', tl: 'Nilo-load ang Katalogo ng Tindahan...',
    ko: '매장 카탈로그를 불러오는 중...', ja: '店舗カタログを読み込んでいます...', ar: 'جارٍ تجهيز كتالوج المتجر...', zh: '正在加载门店商品目录...', pt: 'A carregar o Catálogo da Loja...', ms: 'Menyediakan Katalog Kedai...',
  },
  'app.barcodeSub': {
    id: 'Menghubungkan ke data produk & stok toko terkini', en: 'Syncing the latest store products & stock', de: 'Synchronisiere aktuelle Produkte & Bestände', vi: 'Đang đồng bộ sản phẩm & tồn kho mới nhất', tl: 'Sini-sync ang pinakabagong produkto at stock',
    ko: '최신 매장 상품 및 재고 데이터를 동기화 중입니다', ja: '最新の商品・在庫データを同期中', ar: 'جارٍ مزامنة أحدث منتجات المتجر والمخزون', zh: '正在同步最新商品信息与门店库存', pt: 'A sincronizar produtos e stock atualizados', ms: 'Menghubungkan ke data produk & stok terkini',
  },
  'app.barcodeErrorTitle': {
    id: 'Tautan Toko Tidak Valid', en: 'Invalid Store Link', de: 'Ungültiger Shop-Link', vi: 'Liên kết cửa hàng không hợp lệ', tl: 'Hindi Wastong Link ng Tindahan',
    ko: '유효하지 않은 매장 링크', ja: '無効な店舗リンク', ar: 'رابط المتجر غير صالح', zh: '门店链接无效', pt: 'Link da Loja Inválido', ms: 'Pautan Kedai Tidak Sah',
  },
  'app.barcodeRetry': {
    id: 'Kembali ke Beranda', en: 'Back to Home', de: 'Zurück zur Startseite', vi: 'Quay về trang chủ', tl: 'Bumalik sa Home',
    ko: '홈으로 돌아가기', ja: 'ホームに戻る', ar: 'العودة إلى الرئيسية', zh: '返回首页', pt: 'Voltar ao Início', ms: 'Kembali ke Laman Utama',
  },
  'app.offlineBanner': {
    id: 'Mode Offline: Data katalog lokal perangkat tetap dapat dibuka.',
    en: 'Offline Mode: Saved local store catalog remains viewable.',
    de: 'Offline-Modus: Gespeicherter lokaler Katalog bleibt verfügbar.',
    vi: 'Chế độ ngoại tuyến: Dữ liệu danh mục đã lưu vẫn có thể xem.',
    tl: 'Offline Mode: Maaari pa ring buksan ang naka-save na lokal na katalogo.',
    ko: '오프라인 모드: 기기에 저장된 매장 카탈로그는 계속 볼 수 있습니다.',
    ja: 'オフラインモード：端末に保存されたカタログは引き続き閲覧できます。',
    ar: 'وضع عدم الاتصال: لا يزال بإمكانك تصفح بيانات الكتالوج المحفوظة محليًا.',
    zh: '离线模式：本地缓存目录仍可浏览。',
    pt: 'Modo Offline: O catálogo guardado continua visível.',
    ms: 'Mod Luar Talian: Katalog tersimpan tempatan kekal boleh dibuka.',
  },
  'app.headerShopBtn': {
    id: 'Belanja', en: 'Shop', de: 'Einkaufen', vi: 'Mua sắm', tl: 'Mamili',
    ko: '쇼핑하기', ja: 'お買い物', ar: 'تسوق', zh: '去购物', pt: 'Comprar', ms: 'Belanja',
  },
  'app.headerAdminTooltip': {
    id: 'Portal Pengembang', en: 'Developer Portal', de: 'Entwicklerportal', vi: 'Cổng nhà phát triển', tl: 'Portal ng Developer',
    ko: '개발자 포털', ja: '開発者ポータル', ar: 'بوابة المطور', zh: '开发者后台', pt: 'Portal Programador', ms: 'Portal Pembangun',
  },
  'app.headerLogoutTooltip': {
    id: 'Keluar ke Menu Awal', en: 'Sign Out', de: 'Abmelden', vi: 'Đăng xuất', tl: 'Mag-logout',
    ko: '로그아웃', ja: 'ログアウト', ar: 'تسجيل الخروج', zh: '退出账号', pt: 'Terminar Sessão', ms: 'Log Keluar',
  },
  'app.navHome': {
    id: 'Beranda', en: 'Home', de: 'Startseite', vi: 'Trang chủ', tl: 'Home',
    ko: '홈', ja: 'ホーム', ar: 'الرئيسية', zh: '首页', pt: 'Início', ms: 'Utama',
  },
  'app.adContextStore': {
    id: 'Iklan Toko', en: 'Store Ad', de: 'Shop-Anzeige', vi: 'Quảng cáo cửa hàng', tl: 'Ad ng Tindahan',
    ko: '매장 광고', ja: '店舗広告', ar: 'إعلان المتجر', zh: '门店广告', pt: 'Anúncio da Loja', ms: 'Iklan Kedai',
  },
  'app.adContextDev': {
    id: 'Sponsor Duluin', en: 'Duluin Sponsor', de: 'Duluin-Sponsor', vi: 'Nhà tài trợ Duluin', tl: 'Sponsor ng Duluin',
    ko: 'Duluin 스폰서', ja: 'Duluin スポンサー', ar: 'راعي Duluin', zh: 'Duluin 精选推荐', pt: 'Patrocinador Duluin', ms: 'Penaja Duluin',
  },
  'app.postOrderWaitTitle': {
    id: 'Pesanan Sedang Disiapkan', en: 'Preparing Your Order', de: 'Bestellung wird vorbereitet', vi: 'Đơn hàng đang được chuẩn bị', tl: 'Inihahanda ang Iyong Order',
    ko: '주문을 준비하고 있습니다', ja: 'ご注文を準備中です', ar: 'جارٍ تجهيز طلبك', zh: '正在为您准备订单', pt: 'A Preparar o Seu Pedido', ms: 'Pesanan Sedang Disediakan',
  },
  'app.postOrderWaitSubtitle': {
    id: 'Pesanan Anda sedang dipersiapkan oleh pegawai toko...', en: 'Store staff is preparing your order right now...', de: 'Das Ladenpersonal bereitet Ihre Bestellung vor...', vi: 'Nhân viên cửa hàng đang chuẩn bị đơn cho bạn...', tl: 'Inihahanda na ng staff ang iyong order...',
    ko: '매장 직원이 주문을 준비하고 있습니다...', ja: '店舗スタッフが商品を準備しています...', ar: 'يقوم موظفو المتجر بتجهيز طلبك الآن...', zh: '门店员工正在为您备货...', pt: 'A equipa da loja está a preparar o seu pedido...', ms: 'Pesanan anda sedang disediakan oleh kakitangan kedai...',
  },
  'app.postOrderNumber': {
    id: 'No. Order: {{id}}', en: 'Order No.: {{id}}', de: 'Bestell-Nr.: {{id}}', vi: 'Mã đơn: {{id}}', tl: 'Order No.: {{id}}',
    ko: '주문번호: {{id}}', ja: '注文番号: {{id}}', ar: 'رقم الطلب: {{id}}', zh: '订单号：{{id}}', pt: 'Pedido N.º: {{id}}', ms: 'No. Pesanan: {{id}}',
  },
  'app.postOrderWaitNote': {
    id: 'Anda boleh melanjutkan melihat katalog sambil menunggu pesanan disiapkan.', en: 'You can continue browsing while we prepare your order.', de: 'Sie können weiter im Katalog stöbern, während wir Ihre Bestellung vorbereiten.', vi: 'Bạn có thể tiếp tục xem danh mục trong khi chờ chuẩn bị đơn.', tl: 'Maaari kang magpatuloy sa pagtingin ng katalogo habang hinihintay ang order.',
    ko: '주문이 준비되는 동안 카탈로그를 계속 둘러보실 수 있습니다.', ja: '準備が完了するまで、引き続きカタログをご覧いただけます。', ar: 'يمكنك متابعة تصفح الكتالوج أثناء تجهيز طلبك.', zh: '您可以在等待备货期间继续浏览商品目录。', pt: 'Pode continuar a explorar o catálogo enquanto preparamos o seu pedido.', ms: 'Anda boleh terus melihat katalog sementara pesanan disediakan.',
  },
  'app.postOrderContinue': {
    id: 'Lanjut Lihat Katalog', en: 'Browse Catalog', de: 'Katalog ansehen', vi: 'Xem tiếp danh mục', tl: 'Tingnan ang Katalogo',
    ko: '카탈로그 계속 보기', ja: 'カタログを見る', ar: 'متابعة تصفح الكتالوج', zh: '继续浏览目录', pt: 'Ver Catálogo', ms: 'Terus Lihat Katalog',
  },
  'app.postOrderDoneTitle': {
    id: 'Pesanan Siap & Selesai!', en: 'Your Order is Ready!', de: 'Ihre Bestellung ist bereit!', vi: 'Đơn hàng đã sẵn sàng!', tl: 'Handa na ang Iyong Order!',
    ko: '주문이 완료되었습니다!', ja: 'ご注文の準備が整いました！', ar: 'طلبك جاهز ومكتمل!', zh: '订单已备齐完成！', pt: 'Pedido Pronto e Concluído!', ms: 'Pesanan Sedia & Selesai!',
  },
  'app.postOrderDoneSubtitle': {
    id: 'Terima kasih telah berbelanja di {{store}}.', en: 'Thank you for shopping at {{store}}.', de: 'Vielen Dank für Ihren Einkauf bei {{store}}.', vi: 'Cảm ơn bạn đã mua sắm tại {{store}}.', tl: 'Salamat sa pamimili sa {{store}}.',
    ko: '{{store}}에서 쇼핑해 주셔서 감사합니다.', ja: '{{store}}をご利用いただきありがとうございます。', ar: 'شكرًا لتسوقك في {{store}}.', zh: '感谢您在 {{store}} 购物。', pt: 'Obrigado por comprar em {{store}}.', ms: 'Terima kasih kerana membeli-belah di {{store}}.',
  },
  'app.postOrderDoneAsk': {
    id: 'Bagaimana pengalaman belanja Anda dengan Duluin hari ini?', en: 'How was your Duluin shopping experience today?', de: 'Wie war Ihr Einkaufserlebnis mit Duluin heute?', vi: 'Trải nghiệm mua sắm với Duluin hôm nay của bạn thế nào?', tl: 'Kumusta ang iyong karanasan sa pamimili gamit ang Duluin ngayon?',
    ko: '오늘 Duluin 쇼핑 경험은 어떠셨나요?', ja: '本日のDuluinでのお買い物はいかがでしたか？', ar: 'كيف كانت تجربة تسوقك عبر Duluin اليوم؟', zh: '今天您使用 Duluin 的购物体验如何？', pt: 'Como foi a sua experiência de compra hoje no Duluin?', ms: 'Bagaimana pengalaman membeli-belah dengan Duluin hari ini?',
  },
  'app.postOrderRateBtn': {
    id: 'Beri Penilaian Sekarang', en: 'Rate Us Now', de: 'Jetzt bewerten', vi: 'Đánh giá ngay', tl: 'Mag-rate Ngayon',
    ko: '지금 평가하기', ja: '今すぐ評価する', ar: 'قيّم تجربتك الآن', zh: '立即给予评价', pt: 'Avaliar Agora', ms: 'Beri Penilaian Sekarang',
  },

  'landing.subtitle': {
    id: 'Jalur prioritas belanja harian mu', en: 'Your daily shopping priority lane', de: 'Deine Prioritätsspur für den täglichen Einkauf', vi: 'Làn ưu tiên mua sắm hằng ngày của bạn', tl: 'Ang iyong priority lane sa araw-araw na pamimili',
    ko: '매일 장보기를 위한 우선 패스트트랙', ja: '毎日の買い物を優先レーンでスマートに', ar: 'مسار الأولوية لتسوقك اليومي', zh: '您的日常优先购物通道', pt: 'A sua via prioritária de compras diárias', ms: 'Laluan keutamaan belanja harian anda',
  },
  'landing.greetingCustomer': {
    id: 'Selamat Belanja di Duluin!', en: 'Welcome to Duluin!', de: 'Willkommen bei Duluin!', vi: 'Chào mừng đến với Duluin!', tl: 'Maligayang pagdating sa Duluin!',
    ko: 'Duluin에 오신 것을 환영합니다!', ja: 'Duluinへようこそ！', ar: 'مرحبًا بك في Duluin!', zh: '欢迎使用 Duluin 购物！', pt: 'Bem-vindo ao Duluin!', ms: 'Selamat Membeli-belah di Duluin!',
  },
  'landing.greetingWelcome': {
    id: 'Selamat Datang di {{store}}!', en: 'Welcome to {{store}}!', de: 'Willkommen bei {{store}}!', vi: 'Chào mừng đến {{store}}!', tl: 'Maligayang pagdating sa {{store}}!',
    ko: '{{store}}에 오신 것을 환영합니다!', ja: '{{store}}へようこそ！', ar: 'مرحبًا بك في {{store}}!', zh: '欢迎光临 {{store}}！', pt: 'Bem-vindos à {{store}}!', ms: 'Selamat Datang ke {{store}}!',
  },
  'landing.heroDescCustomer': {
    id: 'Belanja kebutuhan harian lebih cepat tanpa antri. Pilih produk dari katalog toko, langsung checkout, dan tinggal ambil pesanan Anda.',
    en: 'Shop daily essentials faster without queues. Pick products from the store catalog, check out, and pick up your order.',
    de: 'Tägliche Einkäufe schneller ohne Wartezeit erledigen. Produkte wählen, bestellen und direkt abholen.',
    vi: 'Mua sắm nhu yếu phẩm nhanh hơn không cần xếp hàng. Chọn món từ danh mục, thanh toán và nhận hàng.',
    tl: 'Mas mabilis na pamimili nang walang mahabang pila. Pumili sa katalogo, mag-checkout, at kunin ang order.',
    ko: '줄 서지 않고 생필품을 빠르게 쇼핑하세요. 매장 카탈로그에서 고르고 주문 후 바로 픽업하세요.',
    ja: '並ばずに日用品をスピーディーにお買い物。カタログから選んで注文し、優先レーンで受け取れます。',
    ar: 'تسوّق احتياجاتك اليومية بسرعة دون انتظار. اختر المنتجات من كتالوج المتجر وأتمم الطلب واستلمه فورًا.',
    zh: '无需排队，更快采购日常所需。从门店目录挑选商品直接下单，到店即可快速取货。',
    pt: 'Compre itens diários mais rápido e sem filas. Escolha produtos do catálogo e finalize o pedido.',
    ms: 'Beli keperluan harian lebih pantas tanpa beratur. Pilih produk dari katalog kedai dan terus pesan.',
  },
  'landing.heroDescStore': {
    id: 'Jalur prioritas belanja harian mu. Kelola katalog toko, terima orderan real-time, dan permudah transaksi pelanggan secara gratis.',
    en: 'Manage your store catalog, receive real-time orders, and simplify customer checkout for free.',
    de: 'Verwalten Sie Ihren Shop-Katalog, empfangen Sie Echtzeit-Bestellungen und vereinfachen Sie den Checkout kostenlos.',
    vi: 'Quản lý danh mục cửa hàng, nhận đơn thời gian thực và hỗ trợ khách hàng hoàn toàn miễn phí.',
    tl: 'Pamahalaan ang katalogo ng tindahan, tumanggap ng real-time na order, at gawing madali ang bayad nang libre.',
    ko: '매장 카탈로그 관리, 실시간 주문 접수, 고객 결제를 무료로 간편하게 운영하세요.',
    ja: '店舗カタログ管理、リアルタイム注文受付、優先レーン対応をすべて無料で導入できます。',
    ar: 'أدِر كتالوج متجرك واستقبل الطلبات لحظيًا وسهّل معاملات العملاء مجانًا بالكامل.',
    zh: '免费管理门店目录、实时接收订单，让顾客享受快速便捷的日常购物体验。',
    pt: 'Gira o catálogo da sua loja e receba pedidos em tempo real gratuitamente.',
    ms: 'Urus katalog kedai, terima pesanan masa nyata dan mudahkan urusan pelanggan secara percuma.',
  },
  'landing.blockedNotice': {
    id: 'Toko ini sedang dinonaktifkan sementara oleh Pengembang.',
    en: 'This store is currently disabled by the Developer.',
    de: 'Dieser Shop ist derzeit vom Entwickler vorübergehend deaktiviert.',
    vi: 'Cửa hàng này hiện đang bị Nhà phát triển tạm vô hiệu hóa.',
    tl: 'Pansamantalang naka-disable ang tindahang ito ng Developer.',
    ko: '이 매장은 현재 개발자에 의해 일시 비활성화되었습니다.',
    ja: 'この店舗は現在開発者により一時無効化されています。',
    ar: 'هذا المتجر معطل مؤقتًا حاليًا من قبل المطور.',
    zh: '该门店当前已被开发者暂时停用。',
    pt: 'Esta loja está temporariamente desativada pelo Programador.',
    ms: 'Kedai ini sedang dinyahaktifkan sementara oleh Pembangun.',
  },
  'landing.shopBtn': {
    id: 'Mulai Belanja', en: 'Start Shopping', de: 'Jetzt einkaufen', vi: 'Bắt đầu mua sắm', tl: 'Magsimulang Mamili',
    ko: '쇼핑 시작하기', ja: 'お買い物を始める', ar: 'ابدأ التسوق', zh: '开始购物', pt: 'Começar a Comprar', ms: 'Mula Membeli-belah',
  },
  'landing.shopBtnRole': {
    id: 'Konsumen', en: 'Consumer', de: 'Kunde', vi: 'Khách hàng', tl: 'Mamimili',
    ko: '소비자', ja: 'お客様', ar: 'المستهلك', zh: '顾客端', pt: 'Consumidor', ms: 'Pelanggan',
  },
  'landing.barcodeBtn': {
    id: 'Barcode Link Toko', en: 'Store Barcode Link', de: 'Shop-QR-Code-Link', vi: 'Mã QR liên kết cửa hàng', tl: 'Barcode Link ng Tindahan',
    ko: '매장 바코드 링크', ja: '店舗QRコードリンク', ar: 'رابط باركود المتجر', zh: '门店二维码链接', pt: 'Link Código de Barras da Loja', ms: 'Pautan Kod Bar Kedai',
  },
  'landing.barcodeSub': {
    id: 'Bagikan QR & Unduh Aplikasi', en: 'Share QR & Download App', de: 'QR teilen & App laden', vi: 'Chia sẻ QR & Tải ứng dụng', tl: 'Ibahagi ang QR at I-download ang App',
    ko: 'QR 공유 및 앱 다운로드', ja: 'QR共有＆アプリ入手', ar: 'شارك رمز QR وحمّل التطبيق', zh: '分享二维码与下载应用', pt: 'Partilhar QR e Transferir App', ms: 'Kongsi QR & Muat Turun Aplikasi',
  },
  'landing.staffBtn': {
    id: 'Menu Pegawai & Owner', en: 'Staff & Owner Menu', de: 'Personal- & Inhabermenü', vi: 'Menu Nhân viên & Chủ shop', tl: 'Menu ng Staff at Owner',
    ko: '직원 및 점주 메뉴', ja: 'スタッフ・オーナーメニュー', ar: 'قائمة الموظفين والمالك', zh: '员工与店主后台', pt: 'Menu Equipa e Proprietário', ms: 'Menu Kakitangan & Pemilik',
  },
  'landing.barcodeModalTitle': {
    id: 'Barcode Link Toko', en: 'Store Barcode Link', de: 'Shop-QR-Code-Link', vi: 'Mã QR cửa hàng', tl: 'Barcode Link ng Tindahan',
    ko: '매장 바코드 링크', ja: '店舗QRコードリンク', ar: 'رابط باركود المتجر', zh: '门店专属二维码链接', pt: 'Código QR da Loja', ms: 'Pautan Kod Bar Kedai',
  },
  'landing.barcodeModalSub': {
    id: 'Bagikan QR Barcode toko ini kepada pelanggan agar langsung masuk ke katalog toko Anda.',
    en: 'Share this store QR Barcode with customers so they open your store catalog directly.',
    de: 'Teilen Sie diesen QR-Code mit Kunden für den direkten Zugriff auf Ihren Katalog.',
    vi: 'Chia sẻ mã QR này cho khách hàng để mở thẳng danh mục của cửa hàng.',
    tl: 'Ibahagi ang QR Barcode na ito sa mga mamimili upang direktang mabuksan ang katalogo ng iyong tindahan.',
    ko: '고객에게 이 매장 QR 코드를 공유하면 카탈로그로 바로 연결됩니다.',
    ja: 'この店舗QRコードを共有すると、お客様が直接カタログを開けます。',
    ar: 'شارك رمز QR الخاص بالمتجر مع العملاء ليفتحوا كتالوج متجرك مباشرة.',
    zh: '将门店二维码分享给顾客，扫码即可直达本店商品目录。',
    pt: 'Partilhe este Código QR da loja com os clientes para abrirem o catálogo diretamente.',
    ms: 'Kongsi Kod Bar QR kedai ini kepada pelanggan supaya mereka terus masuk ke katalog kedai anda.',
  },
  'landing.downloadBarcodeBtn': {
    id: 'Download Barcode Link Toko', en: 'Download Store Barcode Link', de: 'QR-Code herunterladen', vi: 'Tải mã QR cửa hàng', tl: 'I-download ang Barcode ng Tindahan',
    ko: '매장 바코드 다운로드', ja: '店舗QRコードをダウンロード', ar: 'تحميل باركود المتجر', zh: '下载门店二维码', pt: 'Transferir Código da Loja', ms: 'Muat Turun Pautan Kod Bar Kedai',
  },
  'landing.downloadAppBtn': {
    id: 'Download Aplikasi', en: 'Download App', de: 'App herunterladen', vi: 'Tải ứng dụng', tl: 'I-download ang App',
    ko: '앱 다운로드', ja: 'アプリをダウンロード', ar: 'تحميل التطبيق', zh: '下载应用', pt: 'Transferir Aplicação', ms: 'Muat Turun Aplikasi',
  },
  'landing.barcodeDownloadSuccess': {
    id: 'Kartu Barcode Link Toko berhasil diunduh.', en: 'Store Barcode Link downloaded.', de: 'Shop-QR-Code heruntergeladen.', vi: 'Đã tải thẻ QR cửa hàng.', tl: 'Na-download na ang Barcode ng Tindahan.',
    ko: '매장 바코드 링크를 다운로드했습니다.', ja: '店舗QRコード画像をダウンロードしました。', ar: 'تم تنزيل بطاقة باركود المتجر بنجاح.', zh: '门店二维码已下载成功。', pt: 'Código QR transferido com sucesso.', ms: 'Pautan Kod Bar Kedai berjaya dimuat turun.',
  },
  'landing.priorityCopied': {
    id: 'Tautan Tersalin!', en: 'Link Copied!', de: 'Link kopiert!', vi: 'Đã sao chép liên kết!', tl: 'Nakopya ang Link!',
    ko: '링크가 복사되었습니다!', ja: 'リンクをコピーしました！', ar: 'تم نسخ الرابط!', zh: '链接已复制！', pt: 'Link Copiado!', ms: 'Pautan Disalin!',
  },
  'landing.priorityCopyBtn': {
    id: 'Salin Tautan', en: 'Copy Link', de: 'Link kopieren', vi: 'Sao chép liên kết', tl: 'Kopyahin ang Link',
    ko: '링크 복사', ja: 'リンクをコピー', ar: 'نسخ الرابط', zh: '复制链接', pt: 'Copiar Link', ms: 'Salin Pautan',
  },

  'ad.interstitialSponsored': {
    id: 'Sponsor Resmi', en: 'Official Sponsor', de: 'Offizieller Sponsor', vi: 'Nhà tài trợ chính thức', tl: 'Opisyal na Sponsor',
    ko: '공식 스폰서', ja: '公式スポンサー', ar: 'راعٍ رسمي', zh: '官方赞助广告', pt: 'Patrocinador Oficial', ms: 'Penaja Rasmi',
  },
  'ad.interstitialTitle': {
    id: 'Info Promo & Sponsor Pilihan', en: 'Featured Promo & Sponsor Info', de: 'Aktuelle Angebote & Sponsoren', vi: 'Ưu đãi nổi bật & Tài trợ', tl: 'Mga Tampok na Promo at Sponsor',
    ko: '추천 프로모션 및 스폰서 정보', ja: 'おすすめプロモーション・スポンサー', ar: 'عروض ومعلومات الرعاة المميزة', zh: '精选优惠与赞助信息', pt: 'Promoção e Patrocínio em Destaque', ms: 'Info Promosi & Penaja Pilihan',
  },
  'ad.skipWait': {
    id: 'Tunggu {{s}} detik untuk Skip', en: 'Wait {{s}}s to Skip', de: '{{s}} Sek. warten', vi: 'Chờ {{s}} giây để bỏ qua', tl: 'Maghintay ng {{s}}s para i-skip',
    ko: '{{s}}초 후 건너뛰기', ja: 'あと{{s}}秒でスキップ', ar: 'انتظر {{s}} ثانية للتخطي', zh: '请等待 {{s}} 秒后跳过', pt: 'Aguarde {{s}}s para Saltar', ms: 'Tunggu {{s}} saat untuk Langkau',
  },
  'ad.skipNow': {
    id: 'Skip Iklan', en: 'Skip Ad', de: 'Überspringen', vi: 'Bỏ qua quảng cáo', tl: 'I-skip ang Ad',
    ko: '광고 건너뛰기', ja: '広告をスキップ', ar: 'تخطي الإعلان', zh: '跳过广告', pt: 'Saltar Anúncio', ms: 'Langkau Iklan',
  },
  'ad.tapToContinue': {
    id: 'Video selesai atau tekan Skip Iklan di pojok kanan atas untuk lanjut belanja.',
    en: 'Tap Skip Ad in the corner after countdown or wait for the video to finish.',
    de: 'Tippen Sie nach dem Countdown auf Überspringen oder warten Sie bis zum Videoende.',
    vi: 'Nhấn Bỏ qua quảng cáo hoặc chờ video kết thúc để tiếp tục mua sắm.',
    tl: 'Pindutin ang I-skip ang Ad pagkatapos ng countdown o hintayin matapos ang video.',
    ko: '카운트다운 후 광고 건너뛰기를 누르거나 영상이 끝날 때까지 기다려 주세요.',
    ja: 'カウントダウン後にスキップを押すか、動画終了までお待ちください。',
    ar: 'اضغط على تخطي الإعلان أو انتظر انتهاء الفيديو للمتابعة.',
    zh: '视频播放中，您可等待播放结束或点击跳过广告继续购物。',
    pt: 'Toque em Saltar Anúncio após a contagem ou aguarde o fim do vídeo.',
    ms: 'Tekan Langkau Iklan atau tunggu video tamat untuk terus membeli-belah.',
  },
  'ad.bannerTag': {
    id: 'Info Promo', en: 'Promo Banner', de: 'Aktionsbanner', vi: 'Biểu ngữ khuyến mãi', tl: 'Promo Banner',
    ko: '프로모션 배너', ja: 'プロモバナー', ar: 'إعلان ترويجي', zh: '促销信息', pt: 'Banner Promo', ms: 'Info Promosi',
  },
  'ad.videoBarTag': {
    id: 'Video Promo', en: 'Promo Video', de: 'Werbevideo', vi: 'Video khuyến mãi', tl: 'Promo Video',
    ko: '프로모션 영상', ja: 'プロモ動画', ar: 'فيديو ترويجي', zh: '推广视频', pt: 'Vídeo Promocional', ms: 'Video Promosi',
  },
  'ad.videoBarClose': {
    id: 'Tutup video iklan', en: 'Close video ad', de: 'Werbevideo schließen', vi: 'Đóng video quảng cáo', tl: 'Isara ang video ad',
    ko: '광고 영상 닫기', ja: '広告動画を閉じる', ar: 'إغلاق إعلان الفيديو', zh: '关闭广告视频', pt: 'Fechar vídeo publicitário', ms: 'Tutup iklan video',
  },
  'update.badge': {
    id: 'Pembaruan Aplikasi Tersedia', en: 'App Update Available', de: 'App-Update verfügbar', vi: 'Có bản cập nhật mới', tl: 'May Available na Update ng App',
    ko: '앱 업데이트 가능', ja: 'アプリのアップデートがあります', ar: 'يتوفر تحديث جديد للتطبيق', zh: '发现新版本更新', pt: 'Atualização Disponível', ms: 'Kemas Kini Aplikasi Tersedia',
  },
  'update.title': {
    id: 'Versi Baru v{{version}} Tersedia!', en: 'New Version v{{version}} Available!', de: 'Neue Version v{{version}} verfügbar!', vi: 'Phiên bản mới v{{version}} đã sẵn sàng!', tl: 'Available na ang Bersyon v{{version}}!',
    ko: '새 버전 v{{version}} 출시!', ja: '新バージョン v{{version}} が利用可能です！', ar: 'الإصدار الجديد v{{version}} متوفر الآن!', zh: '全新版本 v{{version}} 已发布！', pt: 'Nova Versão v{{version}} Disponível!', ms: 'Versi Baharu v{{version}} Tersedia!',
  },
  'update.current': {
    id: 'Versi terpasang saat ini: v{{current}} (Build {{code}})', en: 'Installed: v{{current}} (Build {{code}})', de: 'Installiert: v{{current}} (Build {{code}})', vi: 'Phiên bản hiện tại: v{{current}} (Build {{code}})', tl: 'Kasalukuyang bersyon: v{{current}} (Build {{code}})',
    ko: '현재 설치 버전: v{{current}} (Build {{code}})', ja: '現在のバージョン: v{{current}} (Build {{code}})', ar: 'الإصدار المثبت حاليًا: v{{current}} (Build {{code}})', zh: '当前版本：v{{current}}（Build {{code}}）', pt: 'Versão instalada: v{{current}} (Build {{code}})', ms: 'Versi terpasang sekarang: v{{current}} (Build {{code}})',
  },
  'update.notesTitle': {
    id: 'Catatan Pembaruan:', en: 'Release Notes:', de: 'Versionshinweise:', vi: 'Ghi chú cập nhật:', tl: 'Mga Tala ng Paglabas:',
    ko: '업데이트 내용:', ja: '更新内容:', ar: 'ملاحظات التحديث:', zh: '更新日志：', pt: 'Notas de Lançamento:', ms: 'Nota Kemas Kini:',
  },
  'update.forceNote': {
    id: 'Pembaruan ini wajib dipasang untuk kelancaran koneksi dan fitur aplikasi terbaru.',
    en: 'This mandatory update is required for smooth connectivity and latest features.',
    de: 'Dieses Pflicht-Update ist für eine stabile Verbindung und neue Funktionen erforderlich.',
    vi: 'Bản cập nhật bắt buộc này giúp đảm bảo kết nối ổn định và tính năng mới nhất.',
    tl: 'Kinakailangan ang update na ito para sa maayos na koneksyon at mga bagong feature.',
    ko: '원활한 연결과 최신 기능 이용을 위해 필수 업데이트가 필요합니다.',
    ja: '安定した通信と最新機能のために必須のアップデートです。',
    ar: 'هذا التحديث إلزامي لضمان استقرار الاتصال وأحدث الميزات.',
    zh: '此更新为必需版本，安装后可确保功能完整与稳定连接。',
    pt: 'Esta atualização obrigatória é necessária para garantir todas as funcionalidades.',
    ms: 'Kemas kini ini wajib dipasang bagi kelancaran sambungan.',
  },
  'update.laterBtn': {
    id: 'Nanti Saja', en: 'Later', de: 'Später', vi: 'Để sau', tl: 'Mamaya na',
    ko: '나중에', ja: '後で', ar: 'لاحقًا', zh: '稍后提醒', pt: 'Mais Tarde', ms: 'Nanti Sahaja',
  },
  'update.updateBtn': {
    id: 'Update Sekarang', en: 'Update Now', de: 'Jetzt aktualisieren', vi: 'Cập nhật ngay', tl: 'I-update Ngayon',
    ko: '지금 업데이트', ja: '今すぐ更新', ar: 'تحديث الآن', zh: '立即更新', pt: 'Atualizar Agora', ms: 'Kemas Kini Sekarang',
  },
  'pwa.installBtn': {
    id: 'Pasang Aplikasi', en: 'Install App', de: 'App installieren', vi: 'Cài đặt ứng dụng', tl: 'I-install ang App',
    ko: '앱 설치', ja: 'アプリをインストール', ar: 'تثبيت التطبيق', zh: '安装应用', pt: 'Instalar App', ms: 'Pasang Aplikasi',
  },
  'pwa.iosGuideTitle': {
    id: 'Pasang di iPhone / iPad', en: 'Install on iPhone / iPad', de: 'Auf iPhone / iPad installieren', vi: 'Cài trên iPhone / iPad', tl: 'I-install sa iPhone / iPad',
    ko: 'iPhone / iPad에 설치', ja: 'iPhone / iPad にインストール', ar: 'التثبيت على iPhone / iPad', zh: '在 iPhone / iPad 上安装', pt: 'Instalar no iPhone / iPad', ms: 'Pasang di iPhone / iPad',
  },
  'pwa.iosGuideBody': {
    id: 'Ketuk tombol Bagikan (Share) di browser Safari lalu pilih "Tambah ke Layar Utama" (Add to Home Screen).',
    en: 'Tap Share in Safari, then choose "Add to Home Screen".',
    de: 'Tippen Sie in Safari auf „Teilen“ und wählen Sie „Zum Home-Bildschirm“.',
    vi: 'Nhấn Chia sẻ trong Safari rồi chọn "Thêm vào Màn hình chính".',
    tl: 'Pindutin ang Share sa Safari, pagkatapos ay piliin ang "Add to Home Screen".',
    ko: 'Safari에서 공유 버튼을 누른 뒤 "홈 화면에 추가"를 선택하세요.',
    ja: 'Safariの「共有」をタップし、「ホーム画面に追加」を選択してください。',
    ar: 'اضغط على زر المشاركة في Safari ثم اختر "إضافة إلى الشاشة الرئيسية".',
    zh: '在 Safari 浏览器点击“分享”图标，然后选择“添加到主屏幕”。',
    pt: 'Toque em Partilhar no Safari e selecione "Adicionar ao ecrã principal".',
    ms: 'Ketik butang Kongsi dalam Safari kemudian pilih "Tambah ke Skrin Utama".',
  },
  'errorBoundary.title': {
    id: 'Terjadi Gangguan Tampilan', en: 'Something Went Wrong', de: 'Anzeigefehler aufgetreten', vi: 'Đã xảy ra sự cố hiển thị', tl: 'May Naganap na Error',
    ko: '화면 표시 오류', ja: '表示エラーが発生しました', ar: 'حدث خطأ غير متوقع', zh: '页面显示遇到意外异常', pt: 'Ocorreu um Erro de Apresentação', ms: 'Berlaku Gangguan Paparan',
  },
  'errorBoundary.desc': {
    id: 'Aplikasi mengalami kesalahan tak terduga. Jangan khawatir, data toko Anda tetap aman tersimpan.',
    en: 'An unexpected display error occurred. Your store data remains safely stored.',
    de: 'Ein unerwarteter Fehler ist aufgetreten. Ihre Daten bleiben sicher gespeichert.',
    vi: 'Ứng dụng gặp lỗi không mong muốn. Dữ liệu cửa hàng của bạn vẫn được lưu an toàn.',
    tl: 'Nagkaroon ng hindi inaasahang error. Ligtas na nakatago ang data ng iyong tindahan.',
    ko: '예기치 않은 오류가 발생했습니다. 매장 데이터는 안전하게 보관됩니다.',
    ja: '予期しないエラーが発生しました。店舗データは安全に保存されています。',
    ar: 'حدث خطأ غير متوقع في العرض. لا تقلق، بيانات متجرك محفوظة بأمان.',
    zh: '应用遇到了意外错误，不用担心，您的门店数据仍安全保存。',
    pt: 'Ocorreu um erro inesperado. Os dados da sua loja continuam protegidos.',
    ms: 'Aplikasi mengalami ralat yang tidak dijangka. Data kedai anda masih selamat.',
  },
  'errorBoundary.reloadBtn': {
    id: 'Muat Ulang Halaman', en: 'Reload Page', de: 'Seite neu laden', vi: 'Tải lại trang', tl: 'I-reload ang Pahina',
    ko: '페이지 새로고침', ja: 'ページを再読み込み', ar: 'إعادة تحميل الصفحة', zh: '重新加载页面', pt: 'Recarregar Página', ms: 'Muat Semula Halaman',
  },
};
