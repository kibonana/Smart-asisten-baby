import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Phone,
  Shield,
  ShoppingCart,
  Store,
  User,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import {
  authenticateDeveloperAccount,
  authenticateUnifiedLogin,
  registerConsumerAccount,
  toFriendlyAuthError,
} from '../services/authService';
import type { ConsumerAccount, StorePublicInfo, StoreStaffAccount } from '../types';
import type { AppLanguage } from '../i18n/types';
import { useI18n } from '../i18n/I18nContext';
import { AppInfoCenterView } from './AppInfoCenterView';
import { SupermarketQueueIllustration } from './DuluinBackdrop';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark } from './MockupIcons';
import { StoreRegistrationForm } from './StoreRegistrationForm';

interface InitialLoginViewProps {
  isOnline: boolean;
  sessionNotice?: string;
  onClearSessionNotice?: () => void;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role: 'staff' | 'sprinter' | 'owner',
    token: string,
    staffAccount?: StoreStaffAccount
  ) => void;
  onConsumerLoginSuccess: (
    consumer: ConsumerAccount,
    token: string,
    meta?: { isNewRegistration?: boolean }
  ) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
}

type RolePortalMode = 'home' | 'consumer' | 'store' | 'developer' | 'info_center';
type AuthSubTab = 'login' | 'register';

const DEV_TRIGGER_CLICKS = 6;
const DEV_CLICK_RESET_MS = 2500;

interface InitialLoginCopy {
  appIconAriaLabel: string;
  subtitle: string;
  offlineNotice: string;
  consumerTitle: string;
  consumerCta: string;
  storeTitle: string;
  storeFreeBadge: string;
  storeCta: string;
  infoCenterBtn: string;
  back: string;
  consumerPortal: string;
  loginTab: string;
  registerTab: string;
  userIdLabel: string;
  userIdPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  verifying: string;
  signInBtn: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  createUserIdPlaceholder: string;
  minPassPlaceholder: string;
  registering: string;
  registerConsumerBtn: string;
  storePortal: string;
  storeLoginTab: string;
  storeRegisterTab: string;
  storeUserIdLabel: string;
  storeUserIdPlaceholder: string;
  storePassPlaceholder: string;
  storeLoginBtn: string;
  devLoginTitle: string;
  devPassLabel: string;
  devPassPlaceholder: string;
  devLoginBtn: string;
  errMissingLogin: string;
  errMissingRegister: string;
  errLoginFallback: string;
  errRegisterFallback: string;
  errDevMissing: string;
  errDevFallback: string;
}

const INITIAL_LOGIN_COPY: Record<AppLanguage, InitialLoginCopy> = {
  id: {
    appIconAriaLabel: 'Ikon Aplikasi Duluin',
    subtitle: 'Jalur prioritas belanja harian mu',
    offlineNotice: 'Perangkat sedang offline. Hanya akun yang pernah login di perangkat ini yang dapat masuk.',
    consumerTitle: 'Konsumen',
    consumerCta: 'Masuk / Daftar Konsumen',
    storeTitle: 'Toko',
    storeFreeBadge: '100% Gratis',
    storeCta: 'Masuk / Daftar Toko Gratis',
    infoCenterBtn: 'Pusat Informasi',
    back: 'Kembali',
    consumerPortal: 'Portal Konsumen',
    loginTab: 'Login',
    registerTab: 'Register Gratis',
    userIdLabel: 'User ID',
    userIdPlaceholder: 'Masukkan User ID Anda',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Masukkan password',
    showPassword: 'Tampilkan password',
    hidePassword: 'Sembunyikan password',
    verifying: 'Memverifikasi...',
    signInBtn: 'Masuk',
    fullNameLabel: 'Nama Lengkap',
    fullNamePlaceholder: 'Contoh: Rina Wijaya',
    phoneLabel: 'No. HP / WhatsApp',
    phonePlaceholder: 'Contoh: 081234567890',
    createUserIdPlaceholder: 'Buat User ID (tanpa spasi)',
    minPassPlaceholder: 'Minimal 4 karakter',
    registering: 'Mendaftar...',
    registerConsumerBtn: 'Daftar Akun Konsumen',
    storePortal: 'Portal Toko',
    storeLoginTab: 'Login Toko',
    storeRegisterTab: 'Register Toko Gratis',
    storeUserIdLabel: 'User ID Owner / Kasir / Sprinter',
    storeUserIdPlaceholder: 'Masukkan User ID Owner, Kasir, atau Sprinter',
    storePassPlaceholder: 'Masukkan password toko',
    storeLoginBtn: 'Masuk Toko',
    devLoginTitle: 'Login Pengembang',
    devPassLabel: 'Password Pengembang',
    devPassPlaceholder: 'Masukkan password pengembang',
    devLoginBtn: 'Masuk Pengembang',
    errMissingLogin: 'User ID dan password wajib diisi.',
    errMissingRegister: 'Nama, No. HP, User ID (min 2 karakter), dan Password (min 4 karakter) wajib diisi.',
    errLoginFallback: 'User ID atau password tidak sesuai.',
    errRegisterFallback: 'Gagal mendaftarkan akun konsumen.',
    errDevMissing: 'Masukkan password Pengembang.',
    errDevFallback: 'Password Pengembang salah.',
  },
  en: {
    appIconAriaLabel: 'Duluin App Icon',
    subtitle: 'Your daily shopping priority lane',
    offlineNotice: 'Device is offline. Only accounts previously signed in on this device can log in.',
    consumerTitle: 'Consumer',
    consumerCta: 'Consumer Sign In / Register',
    storeTitle: 'Store',
    storeFreeBadge: '100% Free',
    storeCta: 'Free Store Sign In / Register',
    infoCenterBtn: 'Information Center',
    back: 'Back',
    consumerPortal: 'Consumer Portal',
    loginTab: 'Sign In',
    registerTab: 'Free Register',
    userIdLabel: 'User ID',
    userIdPlaceholder: 'Enter your User ID',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    verifying: 'Verifying...',
    signInBtn: 'Sign In',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'e.g. Sarah Johnson',
    phoneLabel: 'Phone / WhatsApp Number',
    phonePlaceholder: 'e.g. +15551234567',
    createUserIdPlaceholder: 'Create a User ID (no spaces)',
    minPassPlaceholder: 'Minimum 4 characters',
    registering: 'Registering...',
    registerConsumerBtn: 'Create Consumer Account',
    storePortal: 'Store Portal',
    storeLoginTab: 'Store Sign In',
    storeRegisterTab: 'Free Store Register',
    storeUserIdLabel: 'Owner / Cashier / Sprinter User ID',
    storeUserIdPlaceholder: 'Enter Owner, Cashier, or Sprinter User ID',
    storePassPlaceholder: 'Enter store password',
    storeLoginBtn: 'Enter Store',
    devLoginTitle: 'Developer Login',
    devPassLabel: 'Developer Password',
    devPassPlaceholder: 'Enter developer password',
    devLoginBtn: 'Developer Sign In',
    errMissingLogin: 'User ID and password are required.',
    errMissingRegister: 'Name, Phone, User ID (min 2 chars), and Password (min 4 chars) are required.',
    errLoginFallback: 'Incorrect User ID or password.',
    errRegisterFallback: 'Failed to register consumer account.',
    errDevMissing: 'Please enter the Developer password.',
    errDevFallback: 'Incorrect Developer password.',
  },
  de: {
    appIconAriaLabel: 'Duluin App-Symbol',
    subtitle: 'Deine Prioritätsspur für den täglichen Einkauf',
    offlineNotice: 'Gerät ist offline. Nur zuvor auf diesem Gerät angemeldete Konten können sich einloggen.',
    consumerTitle: 'Kunde',
    consumerCta: 'Kunde Anmelden / Registrieren',
    storeTitle: 'Geschäft',
    storeFreeBadge: '100% Kostenlos',
    storeCta: 'Kostenlos Anmelden / Registrieren',
    infoCenterBtn: 'Informationszentrum',
    back: 'Zurück',
    consumerPortal: 'Kundenportal',
    loginTab: 'Anmelden',
    registerTab: 'Gratis Registrieren',
    userIdLabel: 'Benutzer-ID',
    userIdPlaceholder: 'Benutzer-ID eingeben',
    passwordLabel: 'Passwort',
    passwordPlaceholder: 'Passwort eingeben',
    showPassword: 'Passwort anzeigen',
    hidePassword: 'Passwort ausblenden',
    verifying: 'Wird überprüft...',
    signInBtn: 'Anmelden',
    fullNameLabel: 'Vollständiger Name',
    fullNamePlaceholder: 'z. B. Anna Weber',
    phoneLabel: 'Telefon- / WhatsApp-Nr.',
    phonePlaceholder: 'z. B. 01701234567',
    createUserIdPlaceholder: 'Benutzer-ID erstellen (ohne Leerzeichen)',
    minPassPlaceholder: 'Mindestens 4 Zeichen',
    registering: 'Registrierung läuft...',
    registerConsumerBtn: 'Kundenkonto erstellen',
    storePortal: 'Geschäftsportal',
    storeLoginTab: 'Shop-Login',
    storeRegisterTab: 'Shop Gratis Registrieren',
    storeUserIdLabel: 'Benutzer-ID Inhaber / Kasse / Sprinter',
    storeUserIdPlaceholder: 'ID von Inhaber, Kasse oder Sprinter eingeben',
    storePassPlaceholder: 'Geschäftspasswort eingeben',
    storeLoginBtn: 'Zum Geschäft',
    devLoginTitle: 'Entwickler-Login',
    devPassLabel: 'Entwickler-Passwort',
    devPassPlaceholder: 'Entwickler-Passwort eingeben',
    devLoginBtn: 'Als Entwickler anmelden',
    errMissingLogin: 'Benutzer-ID und Passwort sind erforderlich.',
    errMissingRegister: 'Name, Telefon, Benutzer-ID (min. 2 Zeichen) und Passwort (min. 4 Zeichen) sind erforderlich.',
    errLoginFallback: 'Benutzer-ID oder Passwort stimmt nicht überein.',
    errRegisterFallback: 'Kundenkonto konnte nicht registriert werden.',
    errDevMissing: 'Bitte Entwickler-Passwort eingeben.',
    errDevFallback: 'Falsches Entwickler-Passwort.',
  },
  vi: {
    appIconAriaLabel: 'Biểu tượng ứng dụng Duluin',
    subtitle: 'Làn ưu tiên mua sắm hằng ngày của bạn',
    offlineNotice: 'Thiết bị đang ngoại tuyến. Chỉ tài khoản từng đăng nhập trên thiết bị này mới có thể vào.',
    consumerTitle: 'Khách hàng',
    consumerCta: 'Đăng nhập / Đăng ký Khách hàng',
    storeTitle: 'Cửa hàng',
    storeFreeBadge: 'Miễn phí 100%',
    storeCta: 'Đăng nhập / Đăng ký Cửa hàng Miễn phí',
    infoCenterBtn: 'Trung tâm thông tin',
    back: 'Quay lại',
    consumerPortal: 'Cổng Khách hàng',
    loginTab: 'Đăng nhập',
    registerTab: 'Đăng ký Miễn phí',
    userIdLabel: 'ID người dùng',
    userIdPlaceholder: 'Nhập ID người dùng của bạn',
    passwordLabel: 'Mật khẩu',
    passwordPlaceholder: 'Nhập mật khẩu',
    showPassword: 'Hiện mật khẩu',
    hidePassword: 'Ẩn mật khẩu',
    verifying: 'Đang xác minh...',
    signInBtn: 'Đăng nhập',
    fullNameLabel: 'Họ và tên',
    fullNamePlaceholder: 'Ví dụ: Nguyễn Minh Anh',
    phoneLabel: 'Số ĐT / WhatsApp',
    phonePlaceholder: 'Ví dụ: 0912345678',
    createUserIdPlaceholder: 'Tạo ID người dùng (không dấu cách)',
    minPassPlaceholder: 'Tối thiểu 4 ký tự',
    registering: 'Đang đăng ký...',
    registerConsumerBtn: 'Đăng ký Tài khoản Khách',
    storePortal: 'Cổng Cửa hàng',
    storeLoginTab: 'Đăng nhập Cửa hàng',
    storeRegisterTab: 'Đăng ký Cửa hàng Miễn phí',
    storeUserIdLabel: 'ID Chủ shop / Thu ngân / Sprinter',
    storeUserIdPlaceholder: 'Nhập ID Chủ shop, Thu ngân hoặc Sprinter',
    storePassPlaceholder: 'Nhập mật khẩu cửa hàng',
    storeLoginBtn: 'Vào Cửa hàng',
    devLoginTitle: 'Đăng nhập Nhà phát triển',
    devPassLabel: 'Mật khẩu Nhà phát triển',
    devPassPlaceholder: 'Nhập mật khẩu nhà phát triển',
    devLoginBtn: 'Đăng nhập Nhà phát triển',
    errMissingLogin: 'Vui lòng nhập ID người dùng và mật khẩu.',
    errMissingRegister: 'Vui lòng nhập Họ tên, SĐT, ID (tối thiểu 2 ký tự) và Mật khẩu (tối thiểu 4 ký tự).',
    errLoginFallback: 'ID người dùng hoặc mật khẩu không khớp.',
    errRegisterFallback: 'Không thể đăng ký tài khoản khách hàng.',
    errDevMissing: 'Vui lòng nhập mật khẩu Nhà phát triển.',
    errDevFallback: 'Mật khẩu Nhà phát triển không đúng.',
  },
  tl: {
    appIconAriaLabel: 'Icon ng Duluin App',
    subtitle: 'Ang iyong priority lane sa araw-araw na pamimili',
    offlineNotice: 'Offline ang device. Mga account lamang na naka-login na rito ang maaaring pumasok.',
    consumerTitle: 'Mamimili',
    consumerCta: 'Mag-login / Magrehistro (Mamimili)',
    storeTitle: 'Tindahan',
    storeFreeBadge: '100% Libre',
    storeCta: 'Libreng Pag-login / Pagrehistro ng Tindahan',
    infoCenterBtn: 'Sentro ng Impormasyon',
    back: 'Bumalik',
    consumerPortal: 'Portal ng Mamimili',
    loginTab: 'Mag-login',
    registerTab: 'Libreng Rehistro',
    userIdLabel: 'User ID',
    userIdPlaceholder: 'Ilagay ang iyong User ID',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Ilagay ang password',
    showPassword: 'Ipakita ang password',
    hidePassword: 'Itago ang password',
    verifying: 'Bine-verify...',
    signInBtn: 'Mag-sign in',
    fullNameLabel: 'Buong Pangalan',
    fullNamePlaceholder: 'Halimbawa: Maria Santos',
    phoneLabel: 'Numero ng Telepono / WhatsApp',
    phonePlaceholder: 'Halimbawa: 09171234567',
    createUserIdPlaceholder: 'Gumawa ng User ID (walang espasyo)',
    minPassPlaceholder: 'Minimum 4 na karakter',
    registering: 'Nagpaparehistro...',
    registerConsumerBtn: 'Gumawa ng Account',
    storePortal: 'Portal ng Tindahan',
    storeLoginTab: 'Login sa Tindahan',
    storeRegisterTab: 'Libreng Rehistro ng Tindahan',
    storeUserIdLabel: 'User ID ng Owner / Cashier / Sprinter',
    storeUserIdPlaceholder: 'Ilagay ang User ID ng Owner, Cashier, o Sprinter',
    storePassPlaceholder: 'Ilagay ang password ng tindahan',
    storeLoginBtn: 'Pumasok sa Tindahan',
    devLoginTitle: 'Login ng Developer',
    devPassLabel: 'Password ng Developer',
    devPassPlaceholder: 'Ilagay ang password ng developer',
    devLoginBtn: 'Mag-sign in bilang Developer',
    errMissingLogin: 'Kinakailangan ang User ID at password.',
    errMissingRegister: 'Kinakailangan ang Pangalan, Telepono, User ID (min 2 char), at Password (min 4 char).',
    errLoginFallback: 'Hindi tugma ang User ID o password.',
    errRegisterFallback: 'Nabigong mairehistro ang account ng mamimili.',
    errDevMissing: 'Ilagay ang password ng Developer.',
    errDevFallback: 'Mali ang password ng Developer.',
  },
  ko: {
    appIconAriaLabel: 'Duluin 앱 아이콘',
    subtitle: '매일 장보기를 위한 우선 패스트트랙',
    offlineNotice: '기기가 오프라인 상태입니다. 이 기기에서 로그인한 기록이 있는 계정만 로그인할 수 있습니다.',
    consumerTitle: '소비자',
    consumerCta: '소비자 로그인 / 회원가입',
    storeTitle: '매장',
    storeFreeBadge: '100% 무료',
    storeCta: '매장 무료 로그인 / 입점 등록',
    infoCenterBtn: '정보 센터',
    back: '뒤로',
    consumerPortal: '소비자 포털',
    loginTab: '로그인',
    registerTab: '무료 회원가입',
    userIdLabel: '사용자 ID',
    userIdPlaceholder: '사용자 ID를 입력하세요',
    passwordLabel: '비밀번호',
    passwordPlaceholder: '비밀번호를 입력하세요',
    showPassword: '비밀번호 표시',
    hidePassword: '비밀번호 숨기기',
    verifying: '확인 중...',
    signInBtn: '로그인',
    fullNameLabel: '이름',
    fullNamePlaceholder: '예: 김민지',
    phoneLabel: '휴대폰 / WhatsApp 번호',
    phonePlaceholder: '예: 01012345678',
    createUserIdPlaceholder: '사용자 ID 생성 (공백 없이)',
    minPassPlaceholder: '최소 4자 이상',
    registering: '가입 처리 중...',
    registerConsumerBtn: '소비자 계정 등록',
    storePortal: '매장 포털',
    storeLoginTab: '매장 로그인',
    storeRegisterTab: '매장 무료 등록',
    storeUserIdLabel: '점주 / 캐셔 / 스프린터 ID',
    storeUserIdPlaceholder: '점주, 캐셔 또는 스프린터 ID 입력',
    storePassPlaceholder: '매장 비밀번호를 입력하세요',
    storeLoginBtn: '매장 입장',
    devLoginTitle: '개발자 로그인',
    devPassLabel: '개발자 비밀번호',
    devPassPlaceholder: '개발자 비밀번호를 입력하세요',
    devLoginBtn: '개발자 로그인',
    errMissingLogin: '사용자 ID와 비밀번호를 입력해 주세요.',
    errMissingRegister: '이름, 연락처, ID(최소 2자), 비밀번호(최소 4자)를 모두 입력해 주세요.',
    errLoginFallback: '사용자 ID 또는 비밀번호가 일치하지 않습니다.',
    errRegisterFallback: '소비자 계정 등록에 실패했습니다.',
    errDevMissing: '개발자 비밀번호를 입력해 주세요.',
    errDevFallback: '개발자 비밀번호가 올바르지 않습니다.',
  },
  ja: {
    appIconAriaLabel: 'Duluin アプリアイコン',
    subtitle: '毎日の買い物を優先レーンでスマートに',
    offlineNotice: '現在オフラインです。この端末で以前ログインしたアカウントのみサインインできます。',
    consumerTitle: 'お客様',
    consumerCta: 'お客様ログイン / 新規登録',
    storeTitle: '店舗',
    storeFreeBadge: '完全無料',
    storeCta: '店舗ログイン / 無料登録',
    infoCenterBtn: 'インフォメーション',
    back: '戻る',
    consumerPortal: 'お客様ポータル',
    loginTab: 'ログイン',
    registerTab: '無料登録',
    userIdLabel: 'ユーザーID',
    userIdPlaceholder: 'ユーザーIDを入力',
    passwordLabel: 'パスワード',
    passwordPlaceholder: 'パスワードを入力',
    showPassword: 'パスワードを表示',
    hidePassword: 'パスワードを隠す',
    verifying: '確認中...',
    signInBtn: 'ログイン',
    fullNameLabel: 'お名前',
    fullNamePlaceholder: '例：佐藤 花子',
    phoneLabel: '携帯番号 / WhatsApp',
    phonePlaceholder: '例：09012345678',
    createUserIdPlaceholder: 'ユーザーIDを作成（スペースなし）',
    minPassPlaceholder: '4文字以上',
    registering: '登録中...',
    registerConsumerBtn: 'お客様アカウントを登録',
    storePortal: '店舗ポータル',
    storeLoginTab: '店舗ログイン',
    storeRegisterTab: '店舗無料登録',
    storeUserIdLabel: 'オーナー / レジ / スプリンター ID',
    storeUserIdPlaceholder: 'オーナー・レジ・スプリンターのIDを入力',
    storePassPlaceholder: '店舗パスワードを入力',
    storeLoginBtn: '店舗へ入る',
    devLoginTitle: '開発者ログイン',
    devPassLabel: '開発者パスワード',
    devPassPlaceholder: '開発者パスワードを入力',
    devLoginBtn: '開発者としてログイン',
    errMissingLogin: 'ユーザーIDとパスワードは必須です。',
    errMissingRegister: 'お名前、電話番号、ユーザーID（2文字以上）、パスワード（4文字以上）を入力してください。',
    errLoginFallback: 'ユーザーIDまたはパスワードが一致しません。',
    errRegisterFallback: 'お客様アカウントの登録に失敗しました。',
    errDevMissing: '開発者パスワードを入力してください。',
    errDevFallback: '開発者パスワードが正しくありません。',
  },
  ar: {
    appIconAriaLabel: 'أيقونة تطبيق Duluin',
    subtitle: 'مسار الأولوية لتسوقك اليومي',
    offlineNotice: 'الجهاز غير متصل بالإنترنت. يمكن فقط للحسابات التي سجلت دخولها سابقًا على هذا الجهاز الدخول.',
    consumerTitle: 'المستهلك',
    consumerCta: 'دخول / تسجيل المستهلك',
    storeTitle: 'المتجر',
    storeFreeBadge: 'مجاني 100%',
    storeCta: 'دخول / تسجيل المتجر مجانًا',
    infoCenterBtn: 'مركز المعلومات',
    back: 'رجوع',
    consumerPortal: 'بوابة المستهلك',
    loginTab: 'تسجيل الدخول',
    registerTab: 'تسجيل مجاني',
    userIdLabel: 'معرّف المستخدم',
    userIdPlaceholder: 'أدخل معرّف المستخدم',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: 'أدخل كلمة المرور',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    verifying: 'جارٍ التحقق...',
    signInBtn: 'دخول',
    fullNameLabel: 'الاسم الكامل',
    fullNamePlaceholder: 'مثال: سارة أحمد',
    phoneLabel: 'رقم الهاتف / واتساب',
    phonePlaceholder: 'مثال: 0501234567',
    createUserIdPlaceholder: 'أنشئ معرّف مستخدم (بدون مسافات)',
    minPassPlaceholder: '4 أحرف على الأقل',
    registering: 'جارٍ التسجيل...',
    registerConsumerBtn: 'إنشاء حساب مستهلك',
    storePortal: 'بوابة المتجر',
    storeLoginTab: 'دخول المتجر',
    storeRegisterTab: 'تسجيل متجر مجاني',
    storeUserIdLabel: 'معرّف المالك / الكاشير / المُجهّز',
    storeUserIdPlaceholder: 'أدخل معرّف المالك أو الكاشير أو المُجهّز',
    storePassPlaceholder: 'أدخل كلمة مرور المتجر',
    storeLoginBtn: 'دخول المتجر',
    devLoginTitle: 'دخول المطوّر',
    devPassLabel: 'كلمة مرور المطوّر',
    devPassPlaceholder: 'أدخل كلمة مرور المطوّر',
    devLoginBtn: 'دخول المطوّر',
    errMissingLogin: 'معرّف المستخدم وكلمة المرور مطلوبان.',
    errMissingRegister: 'الاسم ورقم الهاتف ومعرّف المستخدم (حرفان على الأقل) وكلمة المرور (4 أحرف على الأقل) مطلوبة.',
    errLoginFallback: 'معرّف المستخدم أو كلمة المرور غير صحيحة.',
    errRegisterFallback: 'تعذر تسجيل حساب المستهلك.',
    errDevMissing: 'يرجى إدخال كلمة مرور المطوّر.',
    errDevFallback: 'كلمة مرور المطوّر غير صحيحة.',
  },
  zh: {
    appIconAriaLabel: 'Duluin 应用图标',
    subtitle: '您的日常优先购物通道',
    offlineNotice: '设备当前处于离线状态。仅限此前在本设备上登录过的账号可进入。',
    consumerTitle: '顾客',
    consumerCta: '顾客登录 / 注册',
    storeTitle: '门店',
    storeFreeBadge: '100% 免费',
    storeCta: '门店免费登录 / 注册',
    infoCenterBtn: '信息中心',
    back: '返回',
    consumerPortal: '顾客入口',
    loginTab: '登录',
    registerTab: '免费注册',
    userIdLabel: '账号 ID',
    userIdPlaceholder: '请输入您的账号 ID',
    passwordLabel: '密码',
    passwordPlaceholder: '请输入密码',
    showPassword: '显示密码',
    hidePassword: '隐藏密码',
    verifying: '正在验证...',
    signInBtn: '登录',
    fullNameLabel: '真实姓名',
    fullNamePlaceholder: '例如：林小美',
    phoneLabel: '手机号 / WhatsApp',
    phonePlaceholder: '例如：13800138000',
    createUserIdPlaceholder: '设置账号 ID（不含空格）',
    minPassPlaceholder: '至少 4 位字符',
    registering: '正在注册...',
    registerConsumerBtn: '注册顾客账号',
    storePortal: '门店入口',
    storeLoginTab: '门店登录',
    storeRegisterTab: '免费注册门店',
    storeUserIdLabel: '店主 / 收银员 / 备货员 ID',
    storeUserIdPlaceholder: '请输入店主、收银员或备货员 ID',
    storePassPlaceholder: '请输入门店密码',
    storeLoginBtn: '进入门店',
    devLoginTitle: '开发者登录',
    devPassLabel: '开发者密码',
    devPassPlaceholder: '请输入开发者密码',
    devLoginBtn: '开发者登录',
    errMissingLogin: '请填写账号 ID 和密码。',
    errMissingRegister: '请填写姓名、手机号、账号 ID（至少 2 位）及密码（至少 4 位）。',
    errLoginFallback: '账号 ID 或密码不正确。',
    errRegisterFallback: '注册顾客账号失败。',
    errDevMissing: '请输入开发者密码。',
    errDevFallback: '开发者密码错误。',
  },
  pt: {
    appIconAriaLabel: 'Ícone da Aplicação Duluin',
    subtitle: 'A sua via prioritária de compras diárias',
    offlineNotice: 'Dispositivo offline. Apenas contas que já iniciaram sessão neste dispositivo podem entrar.',
    consumerTitle: 'Consumidor',
    consumerCta: 'Entrar / Registar Consumidor',
    storeTitle: 'Loja',
    storeFreeBadge: '100% Grátis',
    storeCta: 'Entrar / Registar Loja Grátis',
    infoCenterBtn: 'Centro de Informações',
    back: 'Voltar',
    consumerPortal: 'Portal do Consumidor',
    loginTab: 'Entrar',
    registerTab: 'Registo Grátis',
    userIdLabel: 'ID de Utilizador',
    userIdPlaceholder: 'Introduza o seu ID de Utilizador',
    passwordLabel: 'Palavra-passe',
    passwordPlaceholder: 'Introduza a palavra-passe',
    showPassword: 'Mostrar palavra-passe',
    hidePassword: 'Ocultar palavra-passe',
    verifying: 'A verificar...',
    signInBtn: 'Entrar',
    fullNameLabel: 'Nome Completo',
    fullNamePlaceholder: 'Ex.: Mariana Silva',
    phoneLabel: 'Telemóvel / WhatsApp',
    phonePlaceholder: 'Ex.: 912345678',
    createUserIdPlaceholder: 'Crie um ID (sem espaços)',
    minPassPlaceholder: 'Mínimo 4 caracteres',
    registering: 'A registar...',
    registerConsumerBtn: 'Criar Conta de Consumidor',
    storePortal: 'Portal da Loja',
    storeLoginTab: 'Login da Loja',
    storeRegisterTab: 'Registar Loja Grátis',
    storeUserIdLabel: 'ID Proprietário / Caixa / Sprinter',
    storeUserIdPlaceholder: 'Introduza ID do Proprietário, Caixa ou Sprinter',
    storePassPlaceholder: 'Introduza a palavra-passe da loja',
    storeLoginBtn: 'Entrar na Loja',
    devLoginTitle: 'Login de Programador',
    devPassLabel: 'Palavra-passe de Programador',
    devPassPlaceholder: 'Introduza a palavra-passe de programador',
    devLoginBtn: 'Entrar como Programador',
    errMissingLogin: 'ID de Utilizador e palavra-passe são obrigatórios.',
    errMissingRegister: 'Nome, Telemóvel, ID (mín. 2 car.) e Palavra-passe (mín. 4 car.) são obrigatórios.',
    errLoginFallback: 'ID de Utilizador ou palavra-passe inválidos.',
    errRegisterFallback: 'Falha ao registar conta de consumidor.',
    errDevMissing: 'Introduza a palavra-passe de Programador.',
    errDevFallback: 'Palavra-passe de Programador incorreta.',
  },
  ms: {
    appIconAriaLabel: 'Ikon Aplikasi Duluin',
    subtitle: 'Laluan keutamaan belanja harian anda',
    offlineNotice: 'Peranti berada di luar talian. Hanya akaun yang pernah log masuk di peranti ini boleh masuk.',
    consumerTitle: 'Pelanggan',
    consumerCta: 'Log Masuk / Daftar Pelanggan',
    storeTitle: 'Kedai',
    storeFreeBadge: '100% Percuma',
    storeCta: 'Log Masuk / Daftar Kedai Percuma',
    infoCenterBtn: 'Pusat Informasi',
    back: 'Kembali',
    consumerPortal: 'Portal Pelanggan',
    loginTab: 'Log Masuk',
    registerTab: 'Daftar Percuma',
    userIdLabel: 'ID Pengguna',
    userIdPlaceholder: 'Masukkan ID Pengguna anda',
    passwordLabel: 'Kata Laluan',
    passwordPlaceholder: 'Masukkan kata laluan',
    showPassword: 'Papar kata laluan',
    hidePassword: 'Sembunyi kata laluan',
    verifying: 'Mengesahkan...',
    signInBtn: 'Masuk',
    fullNameLabel: 'Nama Penuh',
    fullNamePlaceholder: 'Contoh: Aisyah Rahman',
    phoneLabel: 'No. Telefon / WhatsApp',
    phonePlaceholder: 'Contoh: 0123456789',
    createUserIdPlaceholder: 'Cipta ID Pengguna (tanpa ruang)',
    minPassPlaceholder: 'Minimum 4 aksara',
    registering: 'Mendaftar...',
    registerConsumerBtn: 'Daftar Akaun Pelanggan',
    storePortal: 'Portal Kedai',
    storeLoginTab: 'Log Masuk Kedai',
    storeRegisterTab: 'Daftar Kedai Percuma',
    storeUserIdLabel: 'ID Pemilik / Juruwang / Sprinter',
    storeUserIdPlaceholder: 'Masukkan ID Pemilik, Juruwang, atau Sprinter',
    storePassPlaceholder: 'Masukkan kata laluan kedai',
    storeLoginBtn: 'Masuk Kedai',
    devLoginTitle: 'Log Masuk Pembangun',
    devPassLabel: 'Kata Laluan Pembangun',
    devPassPlaceholder: 'Masukkan kata laluan pembangun',
    devLoginBtn: 'Masuk Pembangun',
    errMissingLogin: 'ID Pengguna dan kata laluan wajib diisi.',
    errMissingRegister: 'Nama, No. Telefon, ID Pengguna (min 2 aksara), dan Kata Laluan (min 4 aksara) wajib diisi.',
    errLoginFallback: 'ID Pengguna atau kata laluan tidak sepadan.',
    errRegisterFallback: 'Gagal mendaftarkan akaun pelanggan.',
    errDevMissing: 'Masukkan kata laluan Pembangun.',
    errDevFallback: 'Kata laluan Pembangun salah.',
  },
};

export const InitialLoginView: React.FC<InitialLoginViewProps> = ({
  isOnline,
  sessionNotice = '',
  onClearSessionNotice,
  onStoreLoginSuccess,
  onConsumerLoginSuccess,
  onDeveloperLoginSuccess,
}) => {
  const { language, tr } = useI18n();
  const copy = INITIAL_LOGIN_COPY[language] || INITIAL_LOGIN_COPY.en;

  const [roleMode, setRoleMode] = useState<RolePortalMode>('home');
  const [subTab, setSubTab] = useState<AuthSubTab>('login');

  // Shared Login state
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Consumer Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUserId, setRegUserId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  // Developer Login state (accessed via 6x sequential clicks on Duluin app icon)
  const [devPassword, setDevPassword] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const logoClickCountRef = useRef(0);
  const logoClickTimerRef = useRef<number | null>(null);

  const resetLogoClickCounter = () => {
    logoClickCountRef.current = 0;
    if (logoClickTimerRef.current !== null) {
      window.clearTimeout(logoClickTimerRef.current);
      logoClickTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (logoClickTimerRef.current !== null) {
        window.clearTimeout(logoClickTimerRef.current);
      }
    };
  }, []);

  const switchRoleMode = (nextMode: RolePortalMode) => {
    resetLogoClickCounter();
    setRoleMode(nextMode);
    setSubTab('login');
    setErrorMsg('');
    setDevError('');
    setDevPassword('');
    setLoginUserId('');
    setLoginPassword('');
    onClearSessionNotice?.();
  };

  const handleDuluinIconClick = () => {
    if (logoClickTimerRef.current !== null) {
      window.clearTimeout(logoClickTimerRef.current);
      logoClickTimerRef.current = null;
    }

    const nextCount = logoClickCountRef.current + 1;
    if (nextCount >= DEV_TRIGGER_CLICKS) {
      resetLogoClickCounter();
      setRoleMode('developer');
      setErrorMsg('');
      setDevError('');
      setDevPassword('');
      setShowDevPass(false);
      onClearSessionNotice?.();
      return;
    }

    logoClickCountRef.current = nextCount;
    logoClickTimerRef.current = window.setTimeout(() => {
      logoClickCountRef.current = 0;
      logoClickTimerRef.current = null;
    }, DEV_CLICK_RESET_MS);
  };

  const handleUnifiedLoginSubmit = async (
    e: React.FormEvent,
    context: 'consumer' | 'store'
  ) => {
    e.preventDefault();
    setErrorMsg('');
    onClearSessionNotice?.();

    const cleanUid = loginUserId.trim();
    if (!cleanUid || !loginPassword) {
      setErrorMsg(copy.errMissingLogin);
      return;
    }

    setLoading(true);
    try {
      const result = await authenticateUnifiedLogin({
        userId: cleanUid,
        password: loginPassword,
        isOnline,
        context,
      });
      setLoginPassword('');
      if (result.role === 'developer') {
        onDeveloperLoginSuccess(result.token);
      } else if (result.role === 'consumer') {
        onConsumerLoginSuccess(result.consumer, result.token, { isNewRegistration: false });
      } else {
        onStoreLoginSuccess(result.store, result.role, result.token, result.staffAccount);
      }
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, copy.errLoginFallback));
    } finally {
      setLoading(false);
    }
  };

  const handleConsumerRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    onClearSessionNotice?.();

    if (!regName.trim() || !regPhone.trim() || regUserId.trim().length < 2 || regPassword.length < 4) {
      setErrorMsg(copy.errMissingRegister);
      return;
    }

    setLoading(true);
    try {
      const { consumer, token } = await registerConsumerAccount({
        name: regName.trim(),
        phone: regPhone.trim(),
        userId: regUserId.trim(),
        password: regPassword,
        isOnline,
      });
      setRegPassword('');
      onConsumerLoginSuccess(consumer, token, { isNewRegistration: true });
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, copy.errRegisterFallback));
    } finally {
      setLoading(false);
    }
  };

  const handleDeveloperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevError('');
    if (!devPassword.trim()) {
      setDevError(copy.errDevMissing);
      return;
    }
    setDevLoading(true);
    try {
      const { token } = await authenticateDeveloperAccount(devPassword, isOnline, '/api/auth/login');
      setDevPassword('');
      resetLogoClickCounter();
      onDeveloperLoginSuccess(token);
    } catch (err) {
      setDevError(toFriendlyAuthError(err, copy.errDevFallback));
    } finally {
      setDevLoading(false);
    }
  };

  return (
    <main className="relative min-h-[100dvh] w-full flex flex-col items-center justify-between px-3.5 pt-3 pb-3 sm:px-6 sm:pt-6 sm:pb-6 overflow-x-clip bg-gradient-to-b from-[#F8FAFC] via-[#F1F5F9] to-[#F8FAFC]">
      {/* Top-right Language Switcher */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-6 z-30">
        <LanguageSwitcher />
      </div>

      {/* Horizontal Duluin Brand Lockup (6x click on icon opens Developer Login) */}
      <header className="relative z-10 w-full max-w-2xl text-center pt-1 pb-1.5 sm:pb-3 animate-pastel-enter stagger-1">
        <div className="inline-flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleDuluinIconClick}
            aria-label={copy.appIconAriaLabel}
            className="group relative rounded-2xl p-0.5 transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-300/60 cursor-pointer"
          >
            <DuluinLogoMark className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-[0_6px_14px_rgba(220,38,38,0.25)] transition-transform duration-150 group-hover:scale-[1.04]" />
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#DC2626]">
            Duluin
          </h1>
        </div>
        <p className="text-xs sm:text-sm font-medium text-[#334155] mt-0.5">
          {copy.subtitle}
        </p>
      </header>

      {/* Center Content */}
      <div
        className={`relative z-10 w-full flex-1 flex flex-col items-center justify-center ${
          roleMode === 'home'
            ? 'max-w-3xl'
            : roleMode === 'info_center' || (roleMode === 'store' && subTab === 'register')
              ? 'max-w-2xl'
              : 'max-w-[440px]'
        }`}
      >
        {/* Global Notices */}
        {!isOnline && (
          <div className="w-full max-w-lg mb-3 p-3.5 rounded-2xl bg-amber-50/95 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5 shadow-xs">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{copy.offlineNotice}</span>
          </div>
        )}

        {sessionNotice && (
          <div
            role="status"
            className="w-full max-w-lg mb-3 p-3.5 rounded-2xl bg-white/95 border border-sky-200 text-[#0F172A] text-xs sm:text-sm font-medium shadow-xs"
          >
            {tr(sessionNotice)}
          </div>
        )}

        {/* HOME VIEW: ILLUSTRATION BAND + 2 CLEAN CARDS (KONSUMEN & TOKO) */}
        {roleMode === 'home' && (
          <div className="w-full flex flex-col items-center">
            {/* Supermarket 2-Queue Contrast Scene (Red Long Queue vs. Green Priority 1-Person Lane) */}
            <div className="relative w-full max-w-2xl rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200/70 shadow-[0_10px_28px_rgba(15,23,42,0.06)] bg-white">
              <div className="h-[145px] sm:h-[210px] w-full">
                <SupermarketQueueIllustration className="w-full h-full object-cover" />
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-white/55 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white/75 to-transparent" />
            </div>

            {/* Two Clean Choice Cards Overlapping Slightly Below Illustration */}
            <section className="relative z-10 w-full max-w-md sm:max-w-2xl -mt-4 sm:-mt-6 px-0.5 sm:px-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 animate-pastel-enter stagger-2">
              {/* Card 1: Konsumen */}
              <button
                type="button"
                onClick={() => switchRoleMode('consumer')}
                className="group text-left bg-white/98 hover:bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 hover:border-blue-300 p-3.5 sm:p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)] transition-all cursor-pointer btn-pastel-spring"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(37,99,235,0.28)] shrink-0">
                    <ShoppingCart className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight">
                    {copy.consumerTitle}
                  </h2>
                </div>
                <div className="mt-2.5 px-3 py-2 rounded-xl border border-slate-200/90 bg-slate-50/70 group-hover:bg-blue-50/60 group-hover:border-blue-200 flex items-center justify-between gap-2 transition-colors">
                  <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    {copy.consumerCta}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>

              {/* Card 2: Toko */}
              <button
                type="button"
                onClick={() => switchRoleMode('store')}
                className="group text-left bg-white/98 hover:bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 hover:border-emerald-300 p-3.5 sm:p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)] transition-all cursor-pointer btn-pastel-spring"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(16,185,129,0.28)] shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight">
                      {copy.storeTitle}
                    </h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                    {copy.storeFreeBadge}
                  </span>
                </div>
                <div className="mt-2.5 px-3 py-2 rounded-xl border border-slate-200/90 bg-slate-50/70 group-hover:bg-emerald-50/60 group-hover:border-emerald-200 flex items-center justify-between gap-2 transition-colors">
                  <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    {copy.storeCta}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#059669] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>
            </section>
          </div>
        )}

        {/* KONSUMEN LOGIN / REGISTER CARD */}
        {roleMode === 'consumer' && (
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.back}</span>
              </button>
              <span className="text-xs font-bold text-[#1D4ED8] tracking-wide">
                {copy.consumerPortal}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {copy.loginTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('register');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {copy.registerTab}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
              >
                {tr(errorMsg)}
              </div>
            )}

            {subTab === 'login' ? (
              <form
                onSubmit={(e) => void handleUnifiedLoginSubmit(e, 'consumer')}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="consumer-login-uid"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    {copy.userIdLabel}
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#2563EB] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 pointer-events-none" />
                    <input
                      id="consumer-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder={copy.userIdPlaceholder}
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-login-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    {copy.passwordLabel}
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#2563EB] focus-within:bg-white transition-all">
                    <Lock className="w-4 h-4 text-[#2563EB] absolute left-3.5 pointer-events-none" />
                    <input
                      id="consumer-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={copy.passwordPlaceholder}
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? copy.hidePassword : copy.showPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(37,99,235,0.25)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{loading ? copy.verifying : copy.signInBtn}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConsumerRegisterSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="consumer-reg-name"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    {copy.fullNameLabel}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder={copy.fullNamePlaceholder}
                      maxLength={80}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-phone"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    {copy.phoneLabel}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-phone"
                      type="tel"
                      inputMode="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder={copy.phonePlaceholder}
                      maxLength={24}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-uid"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    {copy.userIdLabel}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-uid"
                      type="text"
                      value={regUserId}
                      onChange={(e) => setRegUserId(e.target.value)}
                      placeholder={copy.createUserIdPlaceholder}
                      autoComplete="off"
                      autoCapitalize="none"
                      maxLength={60}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    {copy.passwordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-pass"
                      type={showRegPass ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder={copy.minPassPlaceholder}
                      autoComplete="new-password"
                      maxLength={100}
                      required
                      className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((prev) => !prev)}
                      aria-label={showRegPass ? copy.hidePassword : copy.showPassword}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(16,185,129,0.24)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>{loading ? copy.registering : copy.registerConsumerBtn}</span>
                </button>
              </form>
            )}
          </section>
        )}

        {/* TOKO LOGIN / REGISTER GRATIS CARD */}
        {roleMode === 'store' && (
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-[#047857] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.back}</span>
              </button>
              <span className="text-xs font-bold text-[#047857] tracking-wide">
                {copy.storePortal}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-[#047857] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {copy.storeLoginTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('register');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-[#047857] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {copy.storeRegisterTab}
              </button>
            </div>

            {subTab === 'login' ? (
              <form
                onSubmit={(e) => void handleUnifiedLoginSubmit(e, 'store')}
                className="space-y-4"
              >
                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
                  >
                    {tr(errorMsg)}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="store-login-uid"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    {copy.storeUserIdLabel}
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#059669] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#059669] absolute left-3.5 pointer-events-none" />
                    <input
                      id="store-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder={copy.storeUserIdPlaceholder}
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="store-login-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    {copy.passwordLabel}
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#059669] focus-within:bg-white transition-all">
                    <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 pointer-events-none" />
                    <input
                      id="store-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={copy.storePassPlaceholder}
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? copy.hidePassword : copy.showPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(16,185,129,0.24)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{loading ? copy.verifying : copy.storeLoginBtn}</span>
                </button>
              </form>
            ) : (
              <StoreRegistrationForm
                isOnline={isOnline}
                onSuccess={(store, token) => onStoreLoginSuccess(store, 'owner', token)}
              />
            )}
          </section>
        )}

        {/* DEVELOPER LOGIN VIEW (ACCESSED VIA 6X CLICK ON DULUIN APP ICON) */}
        {roleMode === 'developer' && (
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.14)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.back}</span>
              </button>
              <span className="text-xs font-bold text-[#0F172A] tracking-wide inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>{copy.devLoginTitle}</span>
              </span>
            </div>

            <form onSubmit={handleDeveloperSubmit} className="space-y-4">
              {devError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
                >
                  {tr(devError)}
                </div>
              )}

              <div>
                <label
                  htmlFor="dev-pass-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1.5"
                >
                  {copy.devPassLabel}
                </label>
                <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#DC2626] focus-within:bg-white transition-all">
                  <Lock className="w-4 h-4 text-[#DC2626] absolute left-3.5 pointer-events-none" />
                  <input
                    id="dev-pass-input"
                    type={showDevPass ? 'text' : 'password'}
                    value={devPassword}
                    onChange={(e) => setDevPassword(e.target.value)}
                    placeholder={copy.devPassPlaceholder}
                    autoFocus
                    required
                    className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDevPass((prev) => !prev)}
                    aria-label={showDevPass ? copy.hidePassword : copy.showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    {showDevPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={devLoading}
                className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E293B] hover:brightness-110 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(15,23,42,0.22)]"
              >
                {devLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{devLoading ? copy.verifying : copy.devLoginBtn}</span>
              </button>
            </form>
          </section>
        )}
        {/* PUSAT INFORMASI VIEW */}
        {roleMode === 'info_center' && (
          <AppInfoCenterView onBack={() => switchRoleMode('home')} />
        )}
      </div>

      {/* Bottom-right Pusat Informasi entry on Beranda Awal */}
      {roleMode === 'home' ? (
        <footer className="relative z-20 w-full flex items-center justify-end pt-2.5">
          <button
            type="button"
            onClick={() => switchRoleMode('info_center')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-sky-50 border border-slate-200/90 hover:border-sky-300 text-[#0F172A] hover:text-[#0369A1] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Info className="w-4 h-4 text-[#0284C7] shrink-0" />
            <span>{copy.infoCenterBtn}</span>
          </button>
        </footer>
      ) : (
        <div className="h-1 shrink-0" />
      )}
    </main>
  );
};
