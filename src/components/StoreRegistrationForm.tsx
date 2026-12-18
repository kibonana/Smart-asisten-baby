import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  MapPin,
  Store,
  Tag,
  User,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { registerFreeStoreAccount, toFriendlyAuthError } from '../services/authService';
import { dataRepository } from '../services/dataRepository';
import {
  checkGeolocationPermissionState,
  getCachedGpsCoords,
  saveCachedGpsCoords,
} from '../services/permissionsService';
import type { BusinessCategoryRecord, StorePublicInfo } from '../types';
import type { AppLanguage } from '../i18n/types';
import { useI18n } from '../i18n/I18nContext';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';

interface StoreRegistrationFormProps {
  isOnline: boolean;
  onSuccess?: (store: StorePublicInfo, token: string) => void;
  onRegistered?: (store: StorePublicInfo, token: string) => void;
  onCancel?: () => void;
}

interface StoreRegCopy {
  freeBanner: string;
  storeNameLabel: string;
  storeNamePlaceholder: string;
  ownerNameLabel: string;
  ownerNamePlaceholder: string;
  addressLabel: string;
  addressPlaceholder: string;
  provinceLabel: string;
  cityLabel: string;
  cityPlaceholder: string;
  categoryLabel: string;
  coordsTitle: string;
  coordsHint: string;
  gpsLoading: string;
  gpsBtn: string;
  latitudeLabel: string;
  longitudeLabel: string;
  ownerUidLabel: string;
  ownerUidPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  cancelBtn: string;
  submittingBtn: string;
  submitBtn: string;
  errNoGpsSupport: string;
  gpsOk: (lat: number, lng: number) => string;
  errGpsDenied: string;
  errGpsFailed: string;
  errMissingFields: string;
  errUidTooShort: string;
  errPassTooShort: string;
  errMissingCoords: string;
  errRegisterFallback: string;
}

const STORE_REG_COPY: Record<AppLanguage, StoreRegCopy> = {
  id: {
    freeBanner: 'Pendaftaran Toko Duluin 100% GRATIS tanpa biaya langganan.',
    storeNameLabel: 'Nama Toko',
    storeNamePlaceholder: 'Contoh: Toko Maju Jaya',
    ownerNameLabel: 'Nama Owner',
    ownerNamePlaceholder: 'Contoh: Budi Santoso',
    addressLabel: 'Alamat Lengkap Toko',
    addressPlaceholder: 'Contoh: Jl. Merdeka No. 45, Kec. Coblong',
    provinceLabel: 'Provinsi',
    cityLabel: 'Kota / Kabupaten',
    cityPlaceholder: 'Contoh: Bandung',
    categoryLabel: 'Kategori Toko',
    coordsTitle: 'Titik Koordinat Toko (GPS)',
    coordsHint: 'Klik tombol di bawah saat berada di toko agar titik koordinat terbaca otomatis dan toko Anda muncul saat konsumen mencari Toko Terdekat.',
    gpsLoading: 'Membaca Koordinat GPS...',
    gpsBtn: 'Baca Titik Koordinat Toko (GPS)',
    latitudeLabel: 'Latitude',
    longitudeLabel: 'Longitude',
    ownerUidLabel: 'User ID Owner / Toko',
    ownerUidPlaceholder: 'Contoh: majujaya01',
    passwordLabel: 'Password Login',
    passwordPlaceholder: 'Minimal 4 karakter',
    showPassword: 'Sembunyikan password',
    hidePassword: 'Tampilkan password',
    cancelBtn: 'Batal',
    submittingBtn: 'Mendaftarkan Toko...',
    submitBtn: 'Daftarkan Toko Gratis',
    errNoGpsSupport: 'Perangkat/browser tidak mendukung GPS. Masukkan koordinat Latitude & Longitude secara manual.',
    gpsOk: (lat, lng) => `Titik koordinat toko otomatis terbaca (${lat}, ${lng}).`,
    errGpsDenied: 'Izin lokasi GPS ditolak. Aktifkan izin lokasi pada perangkat/browser lalu klik lagi, atau isi koordinat secara manual.',
    errGpsFailed: 'Gagal membaca lokasi GPS saat ini. Pastikan GPS aktif dan Anda berada di area toko, lalu coba lagi.',
    errMissingFields: 'Nama Toko, Nama Owner, Alamat, Provinsi, dan Kota wajib diisi.',
    errUidTooShort: 'User ID minimal 3 karakter.',
    errPassTooShort: 'Password minimal 4 karakter.',
    errMissingCoords: 'Titik koordinat toko wajib diisi (klik tombol Baca Titik Koordinat Toko atau isi Latitude & Longitude).',
    errRegisterFallback: 'Gagal mendaftarkan toko. Periksa data Anda.',
  },
  en: {
    freeBanner: 'Registering your store on Duluin is 100% FREE with no subscription fees.',
    storeNameLabel: 'Store Name',
    storeNamePlaceholder: 'e.g. Fresh Mart Central',
    ownerNameLabel: 'Owner Name',
    ownerNamePlaceholder: 'e.g. John Doe',
    addressLabel: 'Full Store Address',
    addressPlaceholder: 'e.g. 45 Main Street, Downtown',
    provinceLabel: 'Province / Region',
    cityLabel: 'City / District',
    cityPlaceholder: 'e.g. Jakarta',
    categoryLabel: 'Store Category',
    coordsTitle: 'Store Location Coordinates',
    coordsHint: 'Required so shoppers can find your store in Nearby Stores.',
    gpsLoading: 'Getting GPS...',
    gpsBtn: 'Use Current Location (GPS)',
    latitudeLabel: 'Latitude',
    longitudeLabel: 'Longitude',
    ownerUidLabel: 'Owner / Store User ID',
    ownerUidPlaceholder: 'e.g. freshmart01',
    passwordLabel: 'Login Password',
    passwordPlaceholder: 'Minimum 4 characters',
    showPassword: 'Hide password',
    hidePassword: 'Show password',
    cancelBtn: 'Cancel',
    submittingBtn: 'Registering Store...',
    submitBtn: 'Register Store Free',
    errNoGpsSupport: 'Browser does not support GPS. Please enter Latitude & Longitude manually.',
    gpsOk: (lat, lng) => `GPS location captured (${lat}, ${lng}).`,
    errGpsDenied: 'Location permission denied. Enable browser location or enter coordinates manually.',
    errGpsFailed: 'Could not get GPS location. Try again or enter coordinates manually.',
    errMissingFields: 'Store Name, Owner Name, Address, Province, and City are required.',
    errUidTooShort: 'User ID must be at least 3 characters.',
    errPassTooShort: 'Password must be at least 4 characters.',
    errMissingCoords: 'Store coordinates are required (use GPS button or enter Latitude & Longitude).',
    errRegisterFallback: 'Failed to register store. Please check your details.',
  },
  de: {
    freeBanner: 'Die Registrierung Ihres Geschäfts bei Duluin ist 100 % KOSTENLOS ohne Abo-Gebühren.',
    storeNameLabel: 'Geschäftsname',
    storeNamePlaceholder: 'z. B. Markt am Platz',
    ownerNameLabel: 'Inhabername',
    ownerNamePlaceholder: 'z. B. Lukas Müller',
    addressLabel: 'Vollständige Adresse',
    addressPlaceholder: 'z. B. Hauptstraße 45',
    provinceLabel: 'Region / Bundesland',
    cityLabel: 'Stadt / Bezirk',
    cityPlaceholder: 'z. B. Berlin',
    categoryLabel: 'Geschäftskategorie',
    coordsTitle: 'Standortkoordinaten des Geschäfts',
    coordsHint: 'Erforderlich, damit Kunden Ihr Geschäft in der Nähe finden können.',
    gpsLoading: 'GPS wird ermittelt...',
    gpsBtn: 'Aktuellen Standort verwenden (GPS)',
    latitudeLabel: 'Breitengrad',
    longitudeLabel: 'Längengrad',
    ownerUidLabel: 'Benutzer-ID Inhaber / Geschäft',
    ownerUidPlaceholder: 'z. B. marktplatz01',
    passwordLabel: 'Anmelde-Passwort',
    passwordPlaceholder: 'Mindestens 4 Zeichen',
    showPassword: 'Passwort ausblenden',
    hidePassword: 'Passwort anzeigen',
    cancelBtn: 'Abbrechen',
    submittingBtn: 'Geschäft wird registriert...',
    submitBtn: 'Geschäft gratis registrieren',
    errNoGpsSupport: 'Der Browser unterstützt kein GPS. Bitte Koordinaten manuell eingeben.',
    gpsOk: (lat, lng) => `GPS-Standort erfasst (${lat}, ${lng}).`,
    errGpsDenied: 'Standortberechtigung verweigert. Aktivieren Sie GPS oder geben Sie die Koordinaten manuell ein.',
    errGpsFailed: 'GPS-Standort konnte nicht abgerufen werden. Bitte erneut versuchen oder manuell eingeben.',
    errMissingFields: 'Geschäftsname, Inhaber, Adresse, Region und Stadt sind erforderlich.',
    errUidTooShort: 'Benutzer-ID muss mindestens 3 Zeichen lang sein.',
    errPassTooShort: 'Passwort muss mindestens 4 Zeichen lang sein.',
    errMissingCoords: 'Standortkoordinaten sind erforderlich (GPS-Button nutzen oder manuell eingeben).',
    errRegisterFallback: 'Geschäft konnte nicht registriert werden. Bitte Angaben prüfen.',
  },
  vi: {
    freeBanner: 'Đăng ký cửa hàng trên Duluin MIỄN PHÍ 100%, không thu phí duy trì.',
    storeNameLabel: 'Tên cửa hàng',
    storeNamePlaceholder: 'Ví dụ: Siêu thị Mini An Phát',
    ownerNameLabel: 'Tên chủ cửa hàng',
    ownerNamePlaceholder: 'Ví dụ: Trần Văn Hùng',
    addressLabel: 'Địa chỉ đầy đủ',
    addressPlaceholder: 'Ví dụ: 45 Đường Lê Lợi, Quận 1',
    provinceLabel: 'Tỉnh / Khu vực',
    cityLabel: 'Thành phố / Quận',
    cityPlaceholder: 'Ví dụ: TP. Hồ Chí Minh',
    categoryLabel: 'Loại hình cửa hàng',
    coordsTitle: 'Tọa độ vị trí cửa hàng',
    coordsHint: 'Cần thiết để khách hàng tìm thấy cửa hàng của bạn trong mục Cửa hàng gần nhất.',
    gpsLoading: 'Đang lấy GPS...',
    gpsBtn: 'Lấy vị trí hiện tại (GPS)',
    latitudeLabel: 'Vĩ độ (Latitude)',
    longitudeLabel: 'Kinh độ (Longitude)',
    ownerUidLabel: 'ID Chủ shop / Cửa hàng',
    ownerUidPlaceholder: 'Ví dụ: anphat01',
    passwordLabel: 'Mật khẩu đăng nhập',
    passwordPlaceholder: 'Tối thiểu 4 ký tự',
    showPassword: 'Ẩn mật khẩu',
    hidePassword: 'Hiện mật khẩu',
    cancelBtn: 'Hủy',
    submittingBtn: 'Đang đăng ký cửa hàng...',
    submitBtn: 'Đăng ký Cửa hàng Miễn phí',
    errNoGpsSupport: 'Trình duyệt không hỗ trợ GPS. Vui lòng nhập Vĩ độ & Kinh độ thủ công.',
    gpsOk: (lat, lng) => `Đã lấy vị trí GPS thành công (${lat}, ${lng}).`,
    errGpsDenied: 'Quyền vị trí bị từ chối. Hãy bật định vị hoặc nhập tọa độ thủ công.',
    errGpsFailed: 'Không thể lấy vị trí GPS. Vui lòng thử lại hoặc nhập thủ công.',
    errMissingFields: 'Tên cửa hàng, Chủ shop, Địa chỉ, Tỉnh và Thành phố là bắt buộc.',
    errUidTooShort: 'ID người dùng phải có ít nhất 3 ký tự.',
    errPassTooShort: 'Mật khẩu phải có ít nhất 4 ký tự.',
    errMissingCoords: 'Cần có tọa độ cửa hàng (nhấn nút GPS hoặc nhập Vĩ độ & Kinh độ).',
    errRegisterFallback: 'Đăng ký cửa hàng thất bại. Vui lòng kiểm tra lại thông tin.',
  },
  tl: {
    freeBanner: '100% LIBRE ang pagpaparehistro ng tindahan sa Duluin nang walang bayad sa subscription.',
    storeNameLabel: 'Pangalan ng Tindahan',
    storeNamePlaceholder: 'Halimbawa: Tindahang Bayan Mart',
    ownerNameLabel: 'Pangalan ng May-ari',
    ownerNamePlaceholder: 'Halimbawa: Juan Dela Cruz',
    addressLabel: 'Kumpletong Address ng Tindahan',
    addressPlaceholder: 'Halimbawa: 45 Rizal Ave., Makati',
    provinceLabel: 'Lalawigan / Rehiyon',
    cityLabel: 'Lungsod / Bayan',
    cityPlaceholder: 'Halimbawa: Maynila',
    categoryLabel: 'Kategorya ng Tindahan',
    coordsTitle: 'Mga Coordinate ng Tindahan',
    coordsHint: 'Kailangan upang mahanap ng mga mamimili ang iyong tindahan sa Pinakamalapit na Tindahan.',
    gpsLoading: 'Kinukuha ang GPS...',
    gpsBtn: 'Kunin ang Kasalukuyang Lokasyon (GPS)',
    latitudeLabel: 'Latitude',
    longitudeLabel: 'Longitude',
    ownerUidLabel: 'User ID ng May-ari / Tindahan',
    ownerUidPlaceholder: 'Halimbawa: bayanmart01',
    passwordLabel: 'Password sa Pag-login',
    passwordPlaceholder: 'Minimum 4 na karakter',
    showPassword: 'Itago ang password',
    hidePassword: 'Ipakita ang password',
    cancelBtn: 'Kanselahin',
    submittingBtn: 'Inirerehistro ang Tindahan...',
    submitBtn: 'Irehistro ang Tindahan nang Libre',
    errNoGpsSupport: 'Hindi suportado ng browser ang GPS. Ilagay ang Latitude at Longitude nang mano-mano.',
    gpsOk: (lat, lng) => `Matagumpay na nakuha ang lokasyon sa GPS (${lat}, ${lng}).`,
    errGpsDenied: 'Tinanggihan ang pahintulot sa lokasyon. I-on ito sa browser o ilagay ang coordinate nang mano-mano.',
    errGpsFailed: 'Hindi makuha ang lokasyon ng GPS. Subukan muli o ilagay ito nang mano-mano.',
    errMissingFields: 'Kinakailangan ang Pangalan ng Tindahan, May-ari, Address, Lalawigan, at Lungsod.',
    errUidTooShort: 'Ang User ID ay dapat hindi bababa sa 3 karakter.',
    errPassTooShort: 'Ang Password ay dapat hindi bababa sa 4 na karakter.',
    errMissingCoords: 'Kinakailangan ang mga coordinate ng tindahan (gamitin ang GPS button o ilagay ang Latitude at Longitude).',
    errRegisterFallback: 'Nabigong mairehistro ang tindahan. Pakisuri ang iyong mga detalye.',
  },
  ko: {
    freeBanner: 'Duluin 매장 등록은 구독료 없이 100% 무료입니다.',
    storeNameLabel: '매장명',
    storeNamePlaceholder: '예: 푸른마트 본점',
    ownerNameLabel: '점주 이름',
    ownerNamePlaceholder: '예: 박지훈',
    addressLabel: '매장 상세 주소',
    addressPlaceholder: '예: 서울특별시 강남구 테헤란로 45',
    provinceLabel: '시 / 도',
    cityLabel: '시 / 군 / 구',
    cityPlaceholder: '예: 강남구',
    categoryLabel: '매장 업종',
    coordsTitle: '매장 위치 좌표',
    coordsHint: '소비자가 가까운 매장 찾기에서 매장을 검색할 수 있도록 필요합니다.',
    gpsLoading: 'GPS 불러오는 중...',
    gpsBtn: '현재 위치 가져오기 (GPS)',
    latitudeLabel: '위도 (Latitude)',
    longitudeLabel: '경도 (Longitude)',
    ownerUidLabel: '점주 / 매장 사용자 ID',
    ownerUidPlaceholder: '예: blumart01',
    passwordLabel: '로그인 비밀번호',
    passwordPlaceholder: '최소 4자 이상',
    showPassword: '비밀번호 숨기기',
    hidePassword: '비밀번호 표시',
    cancelBtn: '취소',
    submittingBtn: '매장 등록 중...',
    submitBtn: '무료로 매장 등록하기',
    errNoGpsSupport: '브라우저에서 GPS를 지원하지 않습니다. 위도와 경도를 직접 입력해 주세요.',
    gpsOk: (lat, lng) => `GPS 위치가 확인되었습니다 (${lat}, ${lng}).`,
    errGpsDenied: '위치 권한이 거부되었습니다. 브라우저 위치 권한을 허용하거나 좌표를 직접 입력해 주세요.',
    errGpsFailed: '현재 GPS 위치를 가져오지 못했습니다. 다시 시도하거나 직접 입력해 주세요.',
    errMissingFields: '매장명, 점주 이름, 주소, 지역, 도시는 필수 입력 항목입니다.',
    errUidTooShort: '사용자 ID는 최소 3자 이상이어야 합니다.',
    errPassTooShort: '비밀번호는 최소 4자 이상이어야 합니다.',
    errMissingCoords: '매장 위치 좌표가 필요합니다 (GPS 버튼 또는 위도/경도 직접 입력).',
    errRegisterFallback: '매장 등록에 실패했습니다. 입력 정보를 확인해 주세요.',
  },
  ja: {
    freeBanner: 'Duluinへの店舗登録は月額費用なしの完全無料（100% FREE）です。',
    storeNameLabel: '店舗名',
    storeNamePlaceholder: '例：さくらマーケット',
    ownerNameLabel: 'オーナー名',
    ownerNamePlaceholder: '例：田中 太郎',
    addressLabel: '店舗の住所',
    addressPlaceholder: '例：東京都渋谷区〇〇 1-2-3',
    provinceLabel: '都道府県・地域',
    cityLabel: '市区町村',
    cityPlaceholder: '例：渋谷区',
    categoryLabel: '店舗カテゴリー',
    coordsTitle: '店舗の位置座標',
    coordsHint: '近くの店舗検索でお客様が店舗を見つけられるようにするために必要です。',
    gpsLoading: 'GPS取得中...',
    gpsBtn: '現在地を取得 (GPS)',
    latitudeLabel: '緯度 (Latitude)',
    longitudeLabel: '経度 (Longitude)',
    ownerUidLabel: 'オーナー / 店舗 ユーザーID',
    ownerUidPlaceholder: '例：sakuramart01',
    passwordLabel: 'ログインパスワード',
    passwordPlaceholder: '4文字以上',
    showPassword: 'パスワードを隠す',
    hidePassword: 'パスワードを表示',
    cancelBtn: 'キャンセル',
    submittingBtn: '店舗を登録中...',
    submitBtn: '無料で店舗を登録する',
    errNoGpsSupport: 'ブラウザがGPSに対応していません。緯度・経度を手動で入力してください。',
    gpsOk: (lat, lng) => `GPS位置情報を取得しました (${lat}, ${lng})。`,
    errGpsDenied: '位置情報の許可が拒否されました。ブラウザの設定を有効にするか手動で入力してください。',
    errGpsFailed: '現在のGPS位置を取得できませんでした。再試行するか手動で入力してください。',
    errMissingFields: '店舗名、オーナー名、住所、地域、市区町村は必須です。',
    errUidTooShort: 'ユーザーIDは3文字以上にしてください。',
    errPassTooShort: 'パスワードは4文字以上にしてください。',
    errMissingCoords: '店舗の位置座標が必要です（GPSボタンまたは手動入力）。',
    errRegisterFallback: '店舗の登録に失敗しました。入力内容をご確認ください。',
  },
  ar: {
    freeBanner: 'تسجيل متجرك في Duluin مجاني 100% دون أي رسوم اشتراك.',
    storeNameLabel: 'اسم المتجر',
    storeNamePlaceholder: 'مثال: أسواق النور',
    ownerNameLabel: 'اسم المالك',
    ownerNamePlaceholder: 'مثال: خالد العتيبي',
    addressLabel: 'العنوان الكامل للمتجر',
    addressPlaceholder: 'مثال: شارع الملك فهد 45',
    provinceLabel: 'المنطقة / المحافظة',
    cityLabel: 'المدينة / الحي',
    cityPlaceholder: 'مثال: الرياض',
    categoryLabel: 'فئة المتجر',
    coordsTitle: 'إحداثيات موقع المتجر',
    coordsHint: 'مطلوبة ليتمكن العملاء من العثور على متجرك في ميزة البحث عن أقرب المتاجر.',
    gpsLoading: 'جارٍ تحديد الموقع...',
    gpsBtn: 'الحصول على الموقع الحالي (GPS)',
    latitudeLabel: 'خط العرض (Latitude)',
    longitudeLabel: 'خط الطول (Longitude)',
    ownerUidLabel: 'معرّف المالك / المتجر',
    ownerUidPlaceholder: 'مثال: alnoor01',
    passwordLabel: 'كلمة مرور الدخول',
    passwordPlaceholder: '4 أحرف على الأقل',
    showPassword: 'إخفاء كلمة المرور',
    hidePassword: 'إظهار كلمة المرور',
    cancelBtn: 'إلغاء',
    submittingBtn: 'جارٍ تسجيل المتجر...',
    submitBtn: 'تسجيل المتجر مجانًا',
    errNoGpsSupport: 'المتصفح لا يدعم GPS. أدخل خط العرض والطول يدويًا.',
    gpsOk: (lat, lng) => `تم التقاط موقع GPS بنجاح (${lat}، ${lng}).`,
    errGpsDenied: 'تم رفض إذن الموقع. فعّل الموقع في المتصفح أو أدخل الإحداثيات يدويًا.',
    errGpsFailed: 'تعذر الحصول على موقع GPS حاليًا. حاول مجددًا أو أدخل الإحداثيات يدويًا.',
    errMissingFields: 'اسم المتجر واسم المالك والعنوان والمنطقة والمدينة مطلوبة.',
    errUidTooShort: 'معرّف المستخدم يجب أن يكون 3 أحرف على الأقل.',
    errPassTooShort: 'كلمة المرور يجب أن تكون 4 أحرف على الأقل.',
    errMissingCoords: 'إحداثيات موقع المتجر مطلوبة (استخدم زر GPS أو أدخل خط العرض والطول).',
    errRegisterFallback: 'فشل تسجيل المتجر. يرجى التحقق من البيانات.',
  },
  zh: {
    freeBanner: '在 Duluin 注册门店 100% 免费，无任何订阅费用。',
    storeNameLabel: '门店名称',
    storeNamePlaceholder: '例如：优鲜便利超市',
    ownerNameLabel: '店主姓名',
    ownerNamePlaceholder: '例如：张伟',
    addressLabel: '门店详细地址',
    addressPlaceholder: '例如：人民路 45 号',
    provinceLabel: '省份 / 地区',
    cityLabel: '城市 / 区县',
    cityPlaceholder: '例如：上海市',
    categoryLabel: '门店类型',
    coordsTitle: '门店位置坐标',
    coordsHint: '用于让附近顾客在“查找附近门店”中顺利找到您的店铺。',
    gpsLoading: '正在定位 GPS...',
    gpsBtn: '获取当前位置 (GPS)',
    latitudeLabel: '纬度 (Latitude)',
    longitudeLabel: '经度 (Longitude)',
    ownerUidLabel: '店主 / 门店账号 ID',
    ownerUidPlaceholder: '例如：youxian01',
    passwordLabel: '登录密码',
    passwordPlaceholder: '至少 4 位字符',
    showPassword: '隐藏密码',
    hidePassword: '显示密码',
    cancelBtn: '取消',
    submittingBtn: '正在注册门店...',
    submitBtn: '免费注册门店',
    errNoGpsSupport: '当前浏览器不支持 GPS 定位，请手动输入经纬度坐标。',
    gpsOk: (lat, lng) => `已获取 GPS 定位 (${lat}, ${lng})。`,
    errGpsDenied: '定位权限被拒绝，请在浏览器中开启定位或手动填写坐标。',
    errGpsFailed: '暂时无法获取 GPS 位置，请重试或手动填写坐标。',
    errMissingFields: '门店名称、店主姓名、地址、省份及城市均为必填项。',
    errUidTooShort: '账号 ID 至少需要 3 位字符。',
    errPassTooShort: '密码至少需要 4 位字符。',
    errMissingCoords: '请填写门店坐标（可点击 GPS 定位或手动输入经纬度）。',
    errRegisterFallback: '注册门店失败，请检查所填信息。',
  },
  pt: {
    freeBanner: 'O registo da loja no Duluin é 100% GRÁTIS, sem taxas de subscrição.',
    storeNameLabel: 'Nome da Loja',
    storeNamePlaceholder: 'Ex.: Mercado Bom Dia',
    ownerNameLabel: 'Nome do Proprietário',
    ownerNamePlaceholder: 'Ex.: João Almeida',
    addressLabel: 'Morada Completa da Loja',
    addressPlaceholder: 'Ex.: Rua da Liberdade, 45',
    provinceLabel: 'Província / Distrito',
    cityLabel: 'Cidade / Concelho',
    cityPlaceholder: 'Ex.: Lisboa',
    categoryLabel: 'Categoria da Loja',
    coordsTitle: 'Coordenadas de Localização da Loja',
    coordsHint: 'Necessário para os clientes encontrarem a sua loja em Lojas Próximas.',
    gpsLoading: 'A obter GPS...',
    gpsBtn: 'Usar Localização Atual (GPS)',
    latitudeLabel: 'Latitude',
    longitudeLabel: 'Longitude',
    ownerUidLabel: 'ID de Utilizador Proprietário / Loja',
    ownerUidPlaceholder: 'Ex.: bomdia01',
    passwordLabel: 'Palavra-passe de Login',
    passwordPlaceholder: 'Mínimo 4 caracteres',
    showPassword: 'Ocultar palavra-passe',
    hidePassword: 'Mostrar palavra-passe',
    cancelBtn: 'Cancelar',
    submittingBtn: 'A registar Loja...',
    submitBtn: 'Registar Loja Grátis',
    errNoGpsSupport: 'O navegador não suporta GPS. Introduza a Latitude e Longitude manualmente.',
    gpsOk: (lat, lng) => `Localização GPS obtida (${lat}, ${lng}).`,
    errGpsDenied: 'Permissão de localização recusada. Ative no navegador ou preencha manualmente.',
    errGpsFailed: 'Não foi possível obter o GPS. Tente novamente ou preencha manualmente.',
    errMissingFields: 'Nome da Loja, Proprietário, Morada, Província e Cidade são obrigatórios.',
    errUidTooShort: 'O ID de Utilizador deve ter pelo menos 3 caracteres.',
    errPassTooShort: 'A palavra-passe deve ter pelo menos 4 caracteres.',
    errMissingCoords: 'As coordenadas da loja são obrigatórias (use o botão GPS ou preencha manualmente).',
    errRegisterFallback: 'Falha ao registar a loja. Verifique os dados.',
  },
  ms: {
    freeBanner: 'Pendaftaran Kedai Duluin adalah 100% PERCUMA tanpa yuran langganan.',
    storeNameLabel: 'Nama Kedai',
    storeNamePlaceholder: 'Contoh: Kedai Maju Jaya',
    ownerNameLabel: 'Nama Pemilik',
    ownerNamePlaceholder: 'Contoh: Ahmad Zaki',
    addressLabel: 'Alamat Lengkap Kedai',
    addressPlaceholder: 'Contoh: No. 45 Jalan Merdeka',
    provinceLabel: 'Negeri / Wilayah',
    cityLabel: 'Bandar / Daerah',
    cityPlaceholder: 'Contoh: Kuala Lumpur',
    categoryLabel: 'Kategori Kedai',
    coordsTitle: 'Koordinat Lokasi Kedai',
    coordsHint: 'Diperlukan supaya pelanggan dapat mencari kedai anda di ciri Cari Kedai Terdekat.',
    gpsLoading: 'Mengambil GPS...',
    gpsBtn: 'Ambil Lokasi Semasa (GPS)',
    latitudeLabel: 'Latitud',
    longitudeLabel: 'Longitud',
    ownerUidLabel: 'ID Pengguna Pemilik / Kedai',
    ownerUidPlaceholder: 'Contoh: majujaya01',
    passwordLabel: 'Kata Laluan Log Masuk',
    passwordPlaceholder: 'Minimum 4 aksara',
    showPassword: 'Sembunyi kata laluan',
    hidePassword: 'Papar kata laluan',
    cancelBtn: 'Batal',
    submittingBtn: 'Mendaftarkan Kedai...',
    submitBtn: 'Daftarkan Kedai Percuma',
    errNoGpsSupport: 'Pelayar tidak menyokong GPS. Sila masukkan Latitud & Longitud secara manual.',
    gpsOk: (lat, lng) => `Lokasi GPS berjaya diambil (${lat}, ${lng}).`,
    errGpsDenied: 'Kebenaran lokasi ditolak. Aktifkan lokasi pelayar atau isi koordinat secara manual.',
    errGpsFailed: 'Gagal mengambil lokasi GPS semasa. Cuba lagi atau isi secara manual.',
    errMissingFields: 'Nama Kedai, Nama Pemilik, Alamat, Wilayah, dan Bandar wajib diisi.',
    errUidTooShort: 'ID Pengguna minimum 3 aksara.',
    errPassTooShort: 'Kata laluan minimum 4 aksara.',
    errMissingCoords: 'Koordinat lokasi kedai wajib diisi (guna butang GPS atau isi Latitud & Longitud).',
    errRegisterFallback: 'Gagal mendaftarkan kedai. Sila semak data anda.',
  },
};

export const StoreRegistrationForm: React.FC<StoreRegistrationFormProps> = ({
  isOnline,
  onSuccess,
  onRegistered,
  onCancel,
}) => {
  const { language, tr } = useI18n();
  const copy = STORE_REG_COPY[language] || STORE_REG_COPY.en;

  const [categories, setCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [address, setAddress] = useState('');
  const [province, setProvince] = useState(INDONESIA_PROVINCES[5] || 'DKI Jakarta');
  const [city, setCity] = useState('');
  const [businessCategory, setBusinessCategory] = useState(
    DEFAULT_BUSINESS_CATEGORIES[0]?.name || 'Minimarket'
  );
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    dataRepository
      .listBusinessCategories()
      .then((list) => {
        if (active && list.length > 0) {
          setCategories(list);
          setBusinessCategory((prev) =>
            list.some((item) => item.name === prev) ? prev : list[0].name
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const prefillGps = async () => {
      if (latInput || lngInput) return;
      const state = await checkGeolocationPermissionState();
      if (!active || state !== 'granted' || !navigator.geolocation) {
        const recentCached = getCachedGpsCoords(2 * 60 * 1000);
        if (recentCached && active) {
          const lat = Number(recentCached.lat.toFixed(6));
          const lng = Number(recentCached.lng.toFixed(6));
          setLatInput(String(lat));
          setLngInput(String(lng));
        }
        return;
      }
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!active) return;
            const lat = Number(pos.coords.latitude.toFixed(6));
            const lng = Number(pos.coords.longitude.toFixed(6));
            saveCachedGpsCoords(lat, lng);
            setLatInput((prev) => prev || String(lat));
            setLngInput((prev) => prev || String(lng));
            if (Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy > 0) {
              setGpsAccuracyMeters(Math.round(pos.coords.accuracy));
            }
          },
          () => {},
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
        );
      } catch {
        // Ignore blocked geolocation in preview iframes
      }
    };
    void prefillGps();
    return () => {
      active = false;
    };
  }, []);

  const parsedLat = Number(latInput.trim());
  const parsedLng = Number(lngInput.trim());
  const hasValidCoords =
    latInput.trim() !== '' &&
    lngInput.trim() !== '' &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180 &&
    !(parsedLat === 0 && parsedLng === 0);

  const handleGetCurrentLocation = () => {
    setGpsStatus(null);
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus({
        type: 'err',
        text: copy.errNoGpsSupport,
      });
      return;
    }

    setLocatingGps(true);

    const onSuccessPosition = (pos: GeolocationPosition) => {
      setLocatingGps(false);
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const acc =
        Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy > 0
          ? Math.round(pos.coords.accuracy)
          : null;
      saveCachedGpsCoords(lat, lng);
      setLatInput(String(lat));
      setLngInput(String(lng));
      setGpsAccuracyMeters(acc);
      setGpsStatus({
        type: 'ok',
        text: acc ? `${copy.gpsOk(lat, lng)} (Akurasi ±${acc} m)` : copy.gpsOk(lat, lng),
      });
    };

    const onFinalError = (err: GeolocationPositionError) => {
      setLocatingGps(false);
      const msg =
        err.code === err.PERMISSION_DENIED ? copy.errGpsDenied : copy.errGpsFailed;
      setGpsStatus({ type: 'err', text: msg });
    };

    try {
      navigator.geolocation.getCurrentPosition(
        onSuccessPosition,
        (err) => {
          // If high-accuracy GPS times out indoors, automatically retry with network/Wi-Fi positioning
          if (err.code !== err.PERMISSION_DENIED) {
            try {
              navigator.geolocation.getCurrentPosition(
                onSuccessPosition,
                onFinalError,
                { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
              );
              return;
            } catch {
              // Fall through to final error
            }
          }
          onFinalError(err);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } catch {
      setLocatingGps(false);
      setGpsStatus({ type: 'err', text: copy.errGpsFailed });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !ownerName.trim() || !address.trim() || !province.trim() || !city.trim()) {
      setErrorMsg(copy.errMissingFields);
      return;
    }
    if (userId.trim().length < 3) {
      setErrorMsg(copy.errUidTooShort);
      return;
    }
    if (password.length < 4) {
      setErrorMsg(copy.errPassTooShort);
      return;
    }
    if (!hasValidCoords) {
      setErrorMsg(copy.errMissingCoords);
      return;
    }

    setSubmitting(true);
    try {
      const { store, token } = await registerFreeStoreAccount({
        name: name.trim(),
        ownerName: ownerName.trim(),
        address: address.trim(),
        province: province.trim(),
        city: city.trim(),
        businessCategory: businessCategory.trim() || 'Minimarket',
        userId: userId.trim(),
        password,
        latitude: parsedLat,
        longitude: parsedLng,
        isOnline,
      });
      onSuccess?.(store, token);
      onRegistered?.(store, token);
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, copy.errRegisterFallback));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 font-medium flex items-center gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>{copy.freeBanner}</span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
        >
          {tr(errorMsg)}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="reg-store-name" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.storeNameLabel}
          </label>
          <div className="relative">
            <Store className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-store-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={copy.storeNamePlaceholder}
              maxLength={120}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-owner-name" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.ownerNameLabel}
          </label>
          <div className="relative">
            <UserCheck className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-owner-name"
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={copy.ownerNamePlaceholder}
              maxLength={120}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="reg-store-address" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
          {copy.addressLabel}
        </label>
        <div className="relative">
          <MapPin className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-3.5 pointer-events-none" />
          <textarea
            id="reg-store-address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={copy.addressPlaceholder}
            maxLength={300}
            required
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label htmlFor="reg-province" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.provinceLabel}
          </label>
          <select
            id="reg-province"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="w-full min-h-[46px] px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
          >
            {INDONESIA_PROVINCES.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="reg-city" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.cityLabel}
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={copy.cityPlaceholder}
              maxLength={80}
              required
              className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-category" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.categoryLabel}
          </label>
          <div className="relative">
            <Tag className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="reg-category"
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
              className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {localizeBusinessCategoryName(cat.name, language)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Koordinat Lokasi Toko (GPS Otomatis + Info Daftar di Area Toko) */}
      <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#1E293B]">
                {copy.coordsTitle}
              </p>
              {hasValidCoords && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>
                    {language === 'id' ? 'Koordinat Terbaca' : 'Coordinates Locked'}
                    {gpsAccuracyMeters ? ` · ±${gpsAccuracyMeters}m` : ''}
                  </span>
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 leading-relaxed">
              {copy.coordsHint}
            </p>
          </div>
        </div>

        {/* Info Penting: Daftar saat berada tepat di area toko */}
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 flex items-start gap-2 text-[11px] sm:text-xs text-amber-900 leading-relaxed">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="font-medium">
            {language === 'id' ? (
              <>
                <strong className="font-extrabold">Penting — Daftar di Area Toko:</strong> Lakukan
                pendaftaran menggunakan perangkat yang sedang berada{' '}
                <strong className="font-extrabold">tepat di lokasi toko</strong> agar titik
                koordinat GPS toko terbaca akurat dan mudah ditemukan konsumen di menu{' '}
                <strong className="font-extrabold">Cari Toko Terdekat</strong>.
              </>
            ) : (
              <>
                <strong className="font-extrabold">Important — Register at Store Location:</strong>{' '}
                Please register using a device located{' '}
                <strong className="font-extrabold">directly inside your store area</strong> so your
                store GPS coordinates are captured accurately for nearby shopper discovery.
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={locatingGps}
          onClick={handleGetCurrentLocation}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs transition-colors"
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Crosshair className="w-4 h-4" />
          )}
          <span>{locatingGps ? copy.gpsLoading : copy.gpsBtn}</span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-lat" className="block text-[11px] font-bold text-[#475569] mb-1">
              {copy.latitudeLabel}
            </label>
            <input
              id="reg-lat"
              type="number"
              step="any"
              value={latInput}
              onChange={(e) => {
                setLatInput(e.target.value);
                setGpsAccuracyMeters(null);
              }}
              placeholder="-6.208763"
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-sky-200 font-mono text-xs sm:text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reg-lng" className="block text-[11px] font-bold text-[#475569] mb-1">
              {copy.longitudeLabel}
            </label>
            <input
              id="reg-lng"
              type="number"
              step="any"
              value={lngInput}
              onChange={(e) => {
                setLngInput(e.target.value);
                setGpsAccuracyMeters(null);
              }}
              placeholder="106.845599"
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-sky-200 font-mono text-xs sm:text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        {gpsStatus && (
          <p
            className={`text-xs font-semibold ${
              gpsStatus.type === 'ok' ? 'text-emerald-700' : 'text-amber-800'
            }`}
          >
            {gpsStatus.text}
          </p>
        )}
      </div>

      {/* Kredensial Login Toko */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="reg-userid" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.ownerUidLabel}
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-userid"
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder={copy.ownerUidPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              maxLength={60}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            {copy.passwordLabel}
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={copy.passwordPlaceholder}
              autoComplete="new-password"
              maxLength={100}
              required
              className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? copy.showPassword : copy.hidePassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full hover:bg-sky-100 flex items-center justify-center text-[#475569] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-[#475569] font-bold text-sm cursor-pointer"
          >
            {copy.cancelBtn}
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#0F172A] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(56,189,248,0.24)] btn-pastel-spring"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{copy.submittingBtn}</span>
            </>
          ) : (
            <>
              <Store className="w-4 h-4" />
              <span>{copy.submitBtn}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
