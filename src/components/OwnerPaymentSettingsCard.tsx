import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Banknote,
  Building2,
  CheckCircle2,
  Loader2,
  QrCode,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';
import {
  defaultStorePaymentSettingsClient,
  subscribeStorePaymentSettingsInFirestore,
} from '../services/firestoreSync';
import { OwnerAccordionCard } from './OwnerAccordionCard';
import type { StorePaymentSettings, StorePublicInfo } from '../types';

interface OwnerPaymentSettingsCardProps {
  store: StorePublicInfo;
  ownerToken: string;
}

const PAYMENT_SETTINGS_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    trialNote: string;
    cashTitle: string;
    cashDesc: string;
    bankTitle: string;
    bankDesc: string;
    qrisTitle: string;
    qrisDesc: string;
    bankNameLabel: string;
    bankNamePlaceholder: string;
    bankAccLabel: string;
    bankAccPlaceholder: string;
    bankHolderLabel: string;
    bankHolderPlaceholder: string;
    ewalletProviderLabel: string;
    ewalletProviderPlaceholder: string;
    ewalletAccLabel: string;
    ewalletAccPlaceholder: string;
    ewalletNameLabel: string;
    ewalletNamePlaceholder: string;
    qrisMerchantLabel: string;
    qrisMerchantPlaceholder: string;
    qrisPayloadLabel: string;
    qrisPayloadPlaceholder: string;
    qrisImageLabel: string;
    uploadQrisBtn: string;
    removeQrisBtn: string;
    qrisPreviewTitle: string;
    instructionsLabel: string;
    instructionsPlaceholder: string;
    saveBtn: string;
    savingBtn: string;
    activeText: string;
    inactiveText: string;
    errMinOne: string;
    errBankRequired: string;
    errQrisRequired: string;
    errQrisImageTooBig: string;
    savedOk: string;
    saveErr: string;
    badgeLoading: string;
    badgeActiveCount: (n: number) => string;
    summaryLoading: string;
    summaryActive: (methods: string) => string;
    summaryNone: string;
    loadingDetail: string;
    cashShort: string;
    bankShort: string;
    qrisShort: string;
    errReadImg: string;
    errInvalidImg: string;
    errCanvas: string;
  }
> = {
  id: {
    title: 'Pengaturan Metode Pembayaran Toko',
    subtitle:
      'Aktifkan metode yang tampil saat konsumen checkout dan lengkapi rekening/QRIS tujuan toko secara real-time.',
    trialNote:
      'Pada mode Trial Account, hanya metode Cash yang aktif. Aktifkan akun toko resmi untuk mengelola Transfer Bank & QRIS.',
    cashTitle: 'Cash (Bayar Tunai di Kasir)',
    cashDesc: 'Konsumen mengirim orderan lalu membayar tunai di kasir toko.',
    bankTitle: 'Transfer Bank',
    bankDesc: 'Tampilkan nomor rekening tujuan toko untuk pembayaran via transfer bank.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Tampilkan QRIS toko atau nomor e-wallet tujuan untuk pembayaran non-tunai.',
    bankNameLabel: 'Nama Bank',
    bankNamePlaceholder: 'Contoh: BCA / Mandiri / BRI / BNI',
    bankAccLabel: 'Nomor Rekening',
    bankAccPlaceholder: 'Contoh: 1234567890',
    bankHolderLabel: 'Atas Nama Pemilik Rekening',
    bankHolderPlaceholder: 'Contoh: Toko Maju Jaya',
    ewalletProviderLabel: 'Penyedia E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Contoh: QRIS / GoPay / OVO / DANA / ShopeePay',
    ewalletAccLabel: 'Nomor E-Wallet (Opsional jika pakai QRIS)',
    ewalletAccPlaceholder: 'Contoh: 081234567890',
    ewalletNameLabel: 'Atas Nama E-Wallet',
    ewalletNamePlaceholder: 'Contoh: Toko Maju Jaya',
    qrisMerchantLabel: 'Nama Merchant QRIS',
    qrisMerchantPlaceholder: 'Contoh: TOKO MAJU JAYA',
    qrisPayloadLabel: 'Kode String QRIS (EMV Payload - Opsional)',
    qrisPayloadPlaceholder: 'Tempel string QRIS statis (00020101...) agar otomatis jadi QR',
    qrisImageLabel: 'Atau Unggah Gambar QRIS Toko (PNG/JPG)',
    uploadQrisBtn: 'Unggah Gambar QRIS',
    removeQrisBtn: 'Hapus Gambar',
    qrisPreviewTitle: 'Pratinjau QRIS Pembayaran',
    instructionsLabel: 'Catatan Pembayaran untuk Konsumen (Opsional)',
    instructionsPlaceholder: 'Contoh: Mohon sertakan kode order di berita transfer atau tunjukkan bukti bayar.',
    saveBtn: 'Simpan Pengaturan Pembayaran',
    savingBtn: 'Menyimpan...',
    activeText: 'Aktif',
    inactiveText: 'Nonaktif',
    errMinOne: 'Minimal satu metode pembayaran harus tetap aktif.',
    errBankRequired: 'Nama bank, nomor rekening, dan atas nama wajib diisi saat Transfer Bank aktif.',
    errQrisRequired: 'Isi nomor E-Wallet, kode payload QRIS, atau unggah gambar QRIS saat E-Wallet/QRIS aktif.',
    errQrisImageTooBig: 'Ukuran gambar QRIS terlalu besar. Gunakan gambar yang lebih kecil.',
    savedOk: 'Pengaturan pembayaran toko berhasil disimpan dan langsung tersinkronisasi real-time.',
    saveErr: 'Gagal menyimpan pengaturan pembayaran toko.',
    badgeLoading: 'Memuat...',
    badgeActiveCount: (n) => `${n} Metode Aktif`,
    summaryLoading: 'Memuat status metode pembayaran...',
    summaryActive: (methods) => `Aktif: ${methods}`,
    summaryNone: 'Belum ada metode aktif',
    loadingDetail: 'Memuat pengaturan pembayaran...',
    cashShort: 'Cash',
    bankShort: 'Bank',
    qrisShort: 'QRIS / E-Wallet',
    errReadImg: 'Gagal membaca file gambar.',
    errInvalidImg: 'Format gambar tidak valid.',
    errCanvas: 'Canvas tidak tersedia.',
  },
  en: {
    title: 'Store Payment Method Settings',
    subtitle:
      'Toggle checkout payment options for consumers and configure store bank account or QRIS details in real time.',
    trialNote:
      'In Trial Account mode, only Cash checkout is available. Activate a store plan to manage Bank Transfer & QRIS.',
    cashTitle: 'Cash (Pay at Store Cashier)',
    cashDesc: 'Consumers submit an order and pay in cash at the store counter.',
    bankTitle: 'Bank Transfer',
    bankDesc: 'Show store bank account destination details for online transfers.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Show store QRIS code or e-wallet account for digital payments.',
    bankNameLabel: 'Bank Name',
    bankNamePlaceholder: 'e.g. BCA / Mandiri / BRI',
    bankAccLabel: 'Account Number',
    bankAccPlaceholder: 'e.g. 1234567890',
    bankHolderLabel: 'Account Holder Name',
    bankHolderPlaceholder: 'e.g. Maju Jaya Store',
    ewalletProviderLabel: 'E-Wallet / QRIS Provider',
    ewalletProviderPlaceholder: 'e.g. QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'E-Wallet Number (Optional with QRIS)',
    ewalletAccPlaceholder: 'e.g. 081234567890',
    ewalletNameLabel: 'E-Wallet Account Name',
    ewalletNamePlaceholder: 'e.g. Maju Jaya Store',
    qrisMerchantLabel: 'QRIS Merchant Name',
    qrisMerchantPlaceholder: 'e.g. MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS Payload String (Optional)',
    qrisPayloadPlaceholder: 'Paste static QRIS string (00020101...) to render scannable QR',
    qrisImageLabel: 'Or Upload Store QRIS Image (PNG/JPG)',
    uploadQrisBtn: 'Upload QRIS Image',
    removeQrisBtn: 'Remove Image',
    qrisPreviewTitle: 'QRIS Preview',
    instructionsLabel: 'Payment Instructions for Consumers (Optional)',
    instructionsPlaceholder: 'e.g. Please include the order code in your transfer notes.',
    saveBtn: 'Save Payment Settings',
    savingBtn: 'Saving...',
    activeText: 'Active',
    inactiveText: 'Disabled',
    errMinOne: 'At least one payment method must remain enabled.',
    errBankRequired: 'Bank name, account number, and account holder are required when Bank Transfer is active.',
    errQrisRequired: 'Provide an e-wallet number, QRIS string, or upload a QRIS image when E-Wallet/QRIS is active.',
    errQrisImageTooBig: 'QRIS image is too large. Please choose a smaller image.',
    savedOk: 'Store payment settings saved and synced in real time.',
    saveErr: 'Failed to save store payment settings.',
    badgeLoading: 'Loading...',
    badgeActiveCount: (n) => `${n} Active`,
    summaryLoading: 'Loading payment method status...',
    summaryActive: (methods) => `Active: ${methods}`,
    summaryNone: 'No active method',
    loadingDetail: 'Loading payment settings...',
    cashShort: 'Cash',
    bankShort: 'Bank',
    qrisShort: 'QRIS / E-Wallet',
    errReadImg: 'Failed to read image file.',
    errInvalidImg: 'Invalid image format.',
    errCanvas: 'Canvas is unavailable.',
  },
  de: {
    title: 'Zahlungsmethoden des Geschäfts',
    subtitle:
      'Aktivieren Sie Checkout-Zahlungsarten für Kunden und verwalten Sie Bankdaten oder QRIS in Echtzeit.',
    trialNote:
      'Im Testkonto-Modus ist nur Barzahlung an der Kasse aktiv. Aktivieren Sie das Geschäftskonto für Banküberweisung & QRIS.',
    cashTitle: 'Bargeld (An der Kasse zahlen)',
    cashDesc: 'Kunden senden die Bestellung und zahlen bar an der Kasse.',
    bankTitle: 'Banküberweisung',
    bankDesc: 'Zeigt die Bankverbindung des Geschäfts für Überweisungen an.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Zeigt den QRIS-Code oder die E-Wallet-Nummer des Geschäfts an.',
    bankNameLabel: 'Name der Bank',
    bankNamePlaceholder: 'z. B. BCA / Mandiri / BRI',
    bankAccLabel: 'Kontonummer',
    bankAccPlaceholder: 'z. B. 1234567890',
    bankHolderLabel: 'Kontoinhaber',
    bankHolderPlaceholder: 'z. B. Geschäft Maju Jaya',
    ewalletProviderLabel: 'E-Wallet / QRIS-Anbieter',
    ewalletProviderPlaceholder: 'z. B. QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'E-Wallet-Nummer (Optional mit QRIS)',
    ewalletAccPlaceholder: 'z. B. 081234567890',
    ewalletNameLabel: 'Name des E-Wallet-Kontos',
    ewalletNamePlaceholder: 'z. B. Geschäft Maju Jaya',
    qrisMerchantLabel: 'QRIS-Händlername',
    qrisMerchantPlaceholder: 'z. B. MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS-String (EMV Payload - Optional)',
    qrisPayloadPlaceholder: 'Statischen QRIS-String (00020101...) einfügen für automatischen QR-Code',
    qrisImageLabel: 'Oder QRIS-Bild hochladen (PNG/JPG)',
    uploadQrisBtn: 'QRIS-Bild hochladen',
    removeQrisBtn: 'Bild entfernen',
    qrisPreviewTitle: 'QRIS-Vorschau',
    instructionsLabel: 'Zahlungshinweise für Kunden (Optional)',
    instructionsPlaceholder: 'z. B. Bitte Bestellcode im Verwendungszweck angeben.',
    saveBtn: 'Zahlungseinstellungen speichern',
    savingBtn: 'Wird gespeichert...',
    activeText: 'Aktiv',
    inactiveText: 'Inaktiv',
    errMinOne: 'Mindestens eine Zahlungsmethode muss aktiv bleiben.',
    errBankRequired: 'Bankname, Kontonummer und Kontoinhaber sind erforderlich, wenn Banküberweisung aktiv ist.',
    errQrisRequired: 'E-Wallet-Nummer, QRIS-String oder QRIS-Bild erforderlich, wenn E-Wallet/QRIS aktiv ist.',
    errQrisImageTooBig: 'QRIS-Bild ist zu groß. Bitte ein kleineres Bild wählen.',
    savedOk: 'Zahlungseinstellungen gespeichert und in Echtzeit synchronisiert.',
    saveErr: 'Zahlungseinstellungen konnten nicht gespeichert werden.',
    badgeLoading: 'Lädt...',
    badgeActiveCount: (n) => `${n} Aktiv`,
    summaryLoading: 'Zahlungsmethoden werden geladen...',
    summaryActive: (methods) => `Aktiv: ${methods}`,
    summaryNone: 'Keine Methode aktiv',
    loadingDetail: 'Zahlungseinstellungen werden geladen...',
    cashShort: 'Bargeld',
    bankShort: 'Bank',
    qrisShort: 'QRIS / E-Wallet',
    errReadImg: 'Bilddatei konnte nicht gelesen werden.',
    errInvalidImg: 'Ungültiges Bildformat.',
    errCanvas: 'Canvas nicht verfügbar.',
  },
  vi: {
    title: 'Cài đặt phương thức thanh toán cửa hàng',
    subtitle:
      'Bật phương thức hiển thị khi khách thanh toán và cập nhật tài khoản ngân hàng/QRIS theo thời gian thực.',
    trialNote:
      'Ở chế độ Dùng thử, chỉ hỗ trợ Tiền mặt tại quầy. Kích hoạt tài khoản chính thức để dùng Chuyển khoản & QRIS.',
    cashTitle: 'Tiền mặt (Thanh toán tại quầy)',
    cashDesc: 'Khách gửi đơn hàng rồi thanh toán tiền mặt tại quầy thu ngân.',
    bankTitle: 'Chuyển khoản ngân hàng',
    bankDesc: 'Hiển thị số tài khoản ngân hàng của cửa hàng để khách chuyển khoản.',
    qrisTitle: 'Ví điện tử / QRIS',
    qrisDesc: 'Hiển thị mã QRIS hoặc số ví điện tử của cửa hàng.',
    bankNameLabel: 'Tên ngân hàng',
    bankNamePlaceholder: 'Ví dụ: BCA / Mandiri / BRI',
    bankAccLabel: 'Số tài khoản',
    bankAccPlaceholder: 'Ví dụ: 1234567890',
    bankHolderLabel: 'Tên chủ tài khoản',
    bankHolderPlaceholder: 'Ví dụ: Cửa hàng Maju Jaya',
    ewalletProviderLabel: 'Nhà cung cấp Ví / QRIS',
    ewalletProviderPlaceholder: 'Ví dụ: QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'Số ví điện tử (Tùy chọn nếu có QRIS)',
    ewalletAccPlaceholder: 'Ví dụ: 081234567890',
    ewalletNameLabel: 'Tên tài khoản ví',
    ewalletNamePlaceholder: 'Ví dụ: Cửa hàng Maju Jaya',
    qrisMerchantLabel: 'Tên đơn vị QRIS',
    qrisMerchantPlaceholder: 'Ví dụ: MAJU JAYA STORE',
    qrisPayloadLabel: 'Chuỗi QRIS (EMV Payload - Tùy chọn)',
    qrisPayloadPlaceholder: 'Dán chuỗi QRIS tĩnh (00020101...) để tạo mã QR tự động',
    qrisImageLabel: 'Hoặc tải lên ảnh QRIS cửa hàng (PNG/JPG)',
    uploadQrisBtn: 'Tải ảnh QRIS',
    removeQrisBtn: 'Xóa ảnh',
    qrisPreviewTitle: 'Xem trước QRIS',
    instructionsLabel: 'Ghi chú thanh toán cho khách (Tùy chọn)',
    instructionsPlaceholder: 'Ví dụ: Vui lòng ghi mã đơn hàng trong nội dung chuyển khoản.',
    saveBtn: 'Lưu cài đặt thanh toán',
    savingBtn: 'Đang lưu...',
    activeText: 'Đang bật',
    inactiveText: 'Đã tắt',
    errMinOne: 'Phải giữ bật ít nhất một phương thức thanh toán.',
    errBankRequired: 'Cần nhập tên ngân hàng, số tài khoản và chủ tài khoản khi bật Chuyển khoản.',
    errQrisRequired: 'Cần nhập số ví, chuỗi QRIS hoặc tải ảnh QRIS khi bật Ví/QRIS.',
    errQrisImageTooBig: 'Ảnh QRIS quá lớn. Vui lòng chọn ảnh nhỏ hơn.',
    savedOk: 'Đã lưu cài đặt thanh toán và đồng bộ theo thời gian thực.',
    saveErr: 'Không thể lưu cài đặt thanh toán cửa hàng.',
    badgeLoading: 'Đang tải...',
    badgeActiveCount: (n) => `${n} Đang bật`,
    summaryLoading: 'Đang tải trạng thái thanh toán...',
    summaryActive: (methods) => `Đang bật: ${methods}`,
    summaryNone: 'Chưa bật phương thức nào',
    loadingDetail: 'Đang tải cài đặt thanh toán...',
    cashShort: 'Tiền mặt',
    bankShort: 'Ngân hàng',
    qrisShort: 'QRIS / Ví điện tử',
    errReadImg: 'Không thể đọc tệp ảnh.',
    errInvalidImg: 'Định dạng ảnh không hợp lệ.',
    errCanvas: 'Canvas không khả dụng.',
  },
  tl: {
    title: 'Mga Setting ng Paraan ng Pagbabayad',
    subtitle:
      'I-on ang mga paraan ng pagbabayad sa checkout at ilagay ang bank account o QRIS ng tindahan nang real-time.',
    trialNote:
      'Sa Trial Account mode, Cash lamang ang aktibo. I-activate ang opisyal na tindahan para sa Bank Transfer & QRIS.',
    cashTitle: 'Cash (Magbayad sa Kahera)',
    cashDesc: 'Magpapadala ng order ang mamimili at magbabayad ng cash sa kahera.',
    bankTitle: 'Bank Transfer',
    bankDesc: 'Ipakita ang bank account ng tindahan para sa pagbabayad via bank transfer.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Ipakita ang QRIS ng tindahan o numero ng e-wallet para sa cashless payment.',
    bankNameLabel: 'Pangalan ng Bangko',
    bankNamePlaceholder: 'Halimbawa: BCA / Mandiri / BRI',
    bankAccLabel: 'Numero ng Account',
    bankAccPlaceholder: 'Halimbawa: 1234567890',
    bankHolderLabel: 'Pangalan ng May-ari ng Account',
    bankHolderPlaceholder: 'Halimbawa: Tindahan Maju Jaya',
    ewalletProviderLabel: 'Provider ng E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Halimbawa: QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'Numero ng E-Wallet (Opsyonal kung may QRIS)',
    ewalletAccPlaceholder: 'Halimbawa: 081234567890',
    ewalletNameLabel: 'Pangalan sa E-Wallet',
    ewalletNamePlaceholder: 'Halimbawa: Tindahan Maju Jaya',
    qrisMerchantLabel: 'Pangalan ng QRIS Merchant',
    qrisMerchantPlaceholder: 'Halimbawa: MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS Payload String (Opsyonal)',
    qrisPayloadPlaceholder: 'I-paste ang static QRIS string (00020101...) para maging QR',
    qrisImageLabel: 'O Mag-upload ng QRIS Image ng Tindahan (PNG/JPG)',
    uploadQrisBtn: 'Mag-upload ng QRIS Image',
    removeQrisBtn: 'Alisin ang Larawan',
    qrisPreviewTitle: 'Preview ng QRIS',
    instructionsLabel: 'Paalala sa Pagbabayad para sa Mamimili (Opsyonal)',
    instructionsPlaceholder: 'Halimbawa: Ilagay ang order code sa transfer note.',
    saveBtn: 'I-save ang Settings sa Pagbabayad',
    savingBtn: 'Sine-save...',
    activeText: 'Aktibo',
    inactiveText: 'Hindi Aktibo',
    errMinOne: 'Hindi bababa sa isang paraan ng pagbabayad ang dapat manatiling aktibo.',
    errBankRequired: 'Kinakailangan ang pangalan ng bangko, account number, at account holder kapag aktibo ang Bank Transfer.',
    errQrisRequired: 'Maglagay ng e-wallet number, QRIS string, o mag-upload ng QRIS image kapag aktibo ang E-Wallet/QRIS.',
    errQrisImageTooBig: 'Masyadong malaki ang QRIS image. Gumamit ng mas maliit na larawan.',
    savedOk: 'Matagumpay na na-save at na-sync nang real-time ang settings sa pagbabayad.',
    saveErr: 'Nabigong i-save ang settings sa pagbabayad ng tindahan.',
    badgeLoading: 'Nilo-load...',
    badgeActiveCount: (n) => `${n} Aktibo`,
    summaryLoading: 'Nilo-load ang status ng pagbabayad...',
    summaryActive: (methods) => `Aktibo: ${methods}`,
    summaryNone: 'Walang aktibong paraan',
    loadingDetail: 'Nilo-load ang settings ng pagbabayad...',
    cashShort: 'Cash',
    bankShort: 'Bangko',
    qrisShort: 'QRIS / E-Wallet',
    errReadImg: 'Nabigong basahin ang file ng larawan.',
    errInvalidImg: 'Hindi wastong format ng larawan.',
    errCanvas: 'Hindi magamit ang canvas.',
  },
  ko: {
    title: '매장 결제 수단 설정',
    subtitle:
      '고객 결제 시 표시할 수단을 활성화하고 매장 계좌 또는 QRIS 정보를 실시간으로 설정하세요.',
    trialNote:
      '체험 계정 모드에서는 현금 결제만 활성화됩니다. 계좌이체 및 QRIS를 관리하려면 정식 매장을 활성화하세요.',
    cashTitle: '현금 (카운터 현장 결제)',
    cashDesc: '고객이 주문을 전송한 후 매장 카운터에서 현금으로 결제합니다.',
    bankTitle: '계좌이체',
    bankDesc: '계좌이체 결제를 위해 매장의 입금 계좌 번호를 표시합니다.',
    qrisTitle: '전자지갑 / QRIS',
    qrisDesc: '비현금 결제를 위해 매장 QRIS 또는 전자지갑 번호를 표시합니다.',
    bankNameLabel: '은행명',
    bankNamePlaceholder: '예: BCA / Mandiri / BRI',
    bankAccLabel: '계좌번호',
    bankAccPlaceholder: '예: 1234567890',
    bankHolderLabel: '예금주명',
    bankHolderPlaceholder: '예: 마주 자야 스토어',
    ewalletProviderLabel: '전자지갑 / QRIS 제공사',
    ewalletProviderPlaceholder: '예: QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: '전자지갑 번호 (QRIS 사용 시 선택)',
    ewalletAccPlaceholder: '예: 081234567890',
    ewalletNameLabel: '전자지갑 계정 이름',
    ewalletNamePlaceholder: '예: 마주 자야 스토어',
    qrisMerchantLabel: 'QRIS 가맹점명',
    qrisMerchantPlaceholder: '예: MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS 문자열 (EMV Payload - 선택)',
    qrisPayloadPlaceholder: '정적 QRIS 문자열(00020101...)을 붙여넣으면 자동 QR 생성',
    qrisImageLabel: '또는 매장 QRIS 이미지 업로드 (PNG/JPG)',
    uploadQrisBtn: 'QRIS 이미지 업로드',
    removeQrisBtn: '이미지 삭제',
    qrisPreviewTitle: 'QRIS 미리보기',
    instructionsLabel: '고객 결제 안내 메모 (선택)',
    instructionsPlaceholder: '예: 이체 시 주문 번호를 메모에 기재해 주세요.',
    saveBtn: '결제 설정 저장',
    savingBtn: '저장 중...',
    activeText: '활성',
    inactiveText: '비활성',
    errMinOne: '최소 한 가지 결제 수단은 활성화되어 있어야 합니다.',
    errBankRequired: '계좌이체가 활성화된 경우 은행명, 계좌번호, 예금주명이 필수입니다.',
    errQrisRequired: '전자지갑/QRIS가 활성화된 경우 번호, QRIS 문자열 또는 QRIS 이미지를 입력/업로드하세요.',
    errQrisImageTooBig: 'QRIS 이미지 용량이 너무 큽니다. 더 작은 이미지를 선택해 주세요.',
    savedOk: '매장 결제 설정이 저장되어 실시간으로 동기화되었습니다.',
    saveErr: '매장 결제 설정을 저장하지 못했습니다.',
    badgeLoading: '불러오는 중...',
    badgeActiveCount: (n) => `${n}개 활성`,
    summaryLoading: '결제 수단 상태를 불러오는 중...',
    summaryActive: (methods) => `활성: ${methods}`,
    summaryNone: '활성화된 수단 없음',
    loadingDetail: '결제 설정을 불러오는 중...',
    cashShort: '현금',
    bankShort: '계좌이체',
    qrisShort: 'QRIS / 전자지갑',
    errReadImg: '이미지 파일을 읽을 수 없습니다.',
    errInvalidImg: '올바른 이미지 형식이 아닙니다.',
    errCanvas: 'Canvas를 사용할 수 없습니다.',
  },
  ja: {
    title: '店舗のお支払い方法設定',
    subtitle:
      '購入画面に表示する決済方法を有効にし、店舗の口座やQRIS情報をリアルタイムで設定します。',
    trialNote:
      'トライアルアカウントでは現金払いのみ有効です。銀行振込・QRISを管理するには公式店舗を有効化してください。',
    cashTitle: '現金（レジでお支払い）',
    cashDesc: 'お客様が注文を送信し、店頭レジにて現金でお支払いいただきます。',
    bankTitle: '銀行振込',
    bankDesc: '銀行振込用のお振込先口座情報を表示します。',
    qrisTitle: '電子マネー / QRIS',
    qrisDesc: 'キャッシュレス決済用に店舗のQRISまたは電子マネー番号を表示します。',
    bankNameLabel: '銀行名',
    bankNamePlaceholder: '例：BCA / Mandiri / BRI',
    bankAccLabel: '口座番号',
    bankAccPlaceholder: '例：1234567890',
    bankHolderLabel: '口座名義',
    bankHolderPlaceholder: '例：Maju Jaya Store',
    ewalletProviderLabel: '電子マネー / QRIS 提供元',
    ewalletProviderPlaceholder: '例：QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: '電子マネー番号（QRIS併用時は任意）',
    ewalletAccPlaceholder: '例：081234567890',
    ewalletNameLabel: '電子マネー名義',
    ewalletNamePlaceholder: '例：Maju Jaya Store',
    qrisMerchantLabel: 'QRIS 加盟店名',
    qrisMerchantPlaceholder: '例：MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS 文字列（EMVペイロード・任意）',
    qrisPayloadPlaceholder: '静的QRIS文字列（00020101...）を貼り付けると自動QR生成',
    qrisImageLabel: 'または店舗QRIS画像をアップロード（PNG/JPG）',
    uploadQrisBtn: 'QRIS画像をアップロード',
    removeQrisBtn: '画像を削除',
    qrisPreviewTitle: 'QRIS プレビュー',
    instructionsLabel: 'お客様への決済案内メモ（任意）',
    instructionsPlaceholder: '例：振込メモに注文番号をご記入ください。',
    saveBtn: 'お支払い設定を保存',
    savingBtn: '保存中...',
    activeText: '有効',
    inactiveText: '無効',
    errMinOne: '少なくとも1つのお支払い方法を有効にしておく必要があります。',
    errBankRequired: '銀行振込が有効な場合、銀行名・口座番号・口座名義は必須です。',
    errQrisRequired: '電子マネー/QRISが有効な場合、番号・QRIS文字列・QRIS画像のいずれかを入力してください。',
    errQrisImageTooBig: 'QRIS画像のサイズが大きすぎます。より小さい画像をご使用ください。',
    savedOk: '店舗のお支払い設定を保存し、リアルタイム同期しました。',
    saveErr: '店舗のお支払い設定の保存に失敗しました。',
    badgeLoading: '読み込み中...',
    badgeActiveCount: (n) => `${n}件 有効`,
    summaryLoading: '決済方法の状態を読み込み中...',
    summaryActive: (methods) => `有効: ${methods}`,
    summaryNone: '有効な方法がありません',
    loadingDetail: 'お支払い設定を読み込み中...',
    cashShort: '現金',
    bankShort: '銀行振込',
    qrisShort: 'QRIS / 電子マネー',
    errReadImg: '画像ファイルの読み込みに失敗しました。',
    errInvalidImg: '画像形式が無効です。',
    errCanvas: 'Canvas を利用できません。',
  },
  ar: {
    title: 'إعدادات طرق الدفع للمتجر',
    subtitle:
      'فعّل طرق الدفع الظاهرة عند إتمام الطلب وحدّث بيانات الحساب البنكي أو QRIS للمتجر بشكل فوري.',
    trialNote:
      'في وضع الحساب التجريبي، يتوفر الدفع نقدًا فقط. فعّل حساب المتجر الرسمي لإدارة التحويل البنكي وQRIS.',
    cashTitle: 'نقدًا (الدفع عند الصندوق)',
    cashDesc: 'يرسل العميل الطلب ثم يدفع نقدًا عند صندوق المتجر.',
    bankTitle: 'تحويل بنكي',
    bankDesc: 'إظهار بيانات الحساب البنكي للمتجر للتحويلات المصرفية.',
    qrisTitle: 'محفظة إلكترونية / QRIS',
    qrisDesc: 'إظهار رمز QRIS أو رقم المحفظة الإلكترونية للمتجر للدفع الرقمي.',
    bankNameLabel: 'اسم البنك',
    bankNamePlaceholder: 'مثال: BCA / Mandiri / BRI',
    bankAccLabel: 'رقم الحساب',
    bankAccPlaceholder: 'مثال: 1234567890',
    bankHolderLabel: 'اسم صاحب الحساب',
    bankHolderPlaceholder: 'مثال: متجر Maju Jaya',
    ewalletProviderLabel: 'مزوّد المحفظة / QRIS',
    ewalletProviderPlaceholder: 'مثال: QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'رقم المحفظة الإلكترونية (اختياري مع QRIS)',
    ewalletAccPlaceholder: 'مثال: 081234567890',
    ewalletNameLabel: 'اسم حساب المحفظة',
    ewalletNamePlaceholder: 'مثال: متجر Maju Jaya',
    qrisMerchantLabel: 'اسم التاجر في QRIS',
    qrisMerchantPlaceholder: 'مثال: MAJU JAYA STORE',
    qrisPayloadLabel: 'نص QRIS (EMV Payload - اختياري)',
    qrisPayloadPlaceholder: 'الصق نص QRIS الثابت (00020101...) لإنشاء رمز QR تلقائيًا',
    qrisImageLabel: 'أو ارفع صورة QRIS للمتجر (PNG/JPG)',
    uploadQrisBtn: 'رفع صورة QRIS',
    removeQrisBtn: 'حذف الصورة',
    qrisPreviewTitle: 'معاينة QRIS',
    instructionsLabel: 'ملاحظات الدفع للعملاء (اختياري)',
    instructionsPlaceholder: 'مثال: يرجى كتابة رقم الطلب في ملاحظات التحويل.',
    saveBtn: 'حفظ إعدادات الدفع',
    savingBtn: 'جارٍ الحفظ...',
    activeText: 'مفعّل',
    inactiveText: 'معطّل',
    errMinOne: 'يجب أن تبقى طريقة دفع واحدة على الأقل مفعّلة.',
    errBankRequired: 'اسم البنك ورقم الحساب واسم صاحب الحساب مطلوبة عند تفعيل التحويل البنكي.',
    errQrisRequired: 'أدخل رقم المحفظة أو نص QRIS أو ارفع صورة QRIS عند تفعيل المحفظة/QRIS.',
    errQrisImageTooBig: 'حجم صورة QRIS كبير جدًا. يرجى اختيار صورة أصغر.',
    savedOk: 'تم حفظ إعدادات الدفع للمتجر ومزامنتها فورًا.',
    saveErr: 'فشل حفظ إعدادات الدفع للمتجر.',
    badgeLoading: 'جارٍ التحميل...',
    badgeActiveCount: (n) => `${n} مفعّلة`,
    summaryLoading: 'جارٍ تحميل حالة طرق الدفع...',
    summaryActive: (methods) => `المفعّل: ${methods}`,
    summaryNone: 'لا توجد طريقة مفعّلة',
    loadingDetail: 'جارٍ تحميل إعدادات الدفع...',
    cashShort: 'نقدًا',
    bankShort: 'تحويل بنكي',
    qrisShort: 'QRIS / محفظة',
    errReadImg: 'تعذرت قراءة ملف الصورة.',
    errInvalidImg: 'تنسيق الصورة غير صالح.',
    errCanvas: 'لوحة الرسم غير متوفرة.',
  },
  zh: {
    title: '门店收款方式设置',
    subtitle: '实时开启或关闭顾客结账支付方式，并设置门店收款银行账号或 QRIS 信息。',
    trialNote: '试用账号仅支持现金收款。开通正式门店后即可管理银行转账和 QRIS。',
    cashTitle: '现金（柜台现付）',
    cashDesc: '顾客提交订单后到门店收银台现金付款。',
    bankTitle: '银行转账',
    bankDesc: '展示门店银行收款账号供顾客线上转账。',
    qrisTitle: '电子钱包 / QRIS',
    qrisDesc: '展示门店 QRIS 二维码或电子钱包收款账号。',
    bankNameLabel: '银行名称',
    bankNamePlaceholder: '例如：BCA / Mandiri / BRI',
    bankAccLabel: '银行账号',
    bankAccPlaceholder: '例如：1234567890',
    bankHolderLabel: '户名',
    bankHolderPlaceholder: '例如：Duluin 官方商户',
    ewalletProviderLabel: '电子钱包 / QRIS 渠道',
    ewalletProviderPlaceholder: '例如：QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: '电子钱包账号（如已填 QRIS 可选）',
    ewalletAccPlaceholder: '例如：081234567890',
    ewalletNameLabel: '电子钱包户名',
    ewalletNamePlaceholder: '例如：Duluin 商店',
    qrisMerchantLabel: 'QRIS 商户名称',
    qrisMerchantPlaceholder: '例如：MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS 字符串内容（可选）',
    qrisPayloadPlaceholder: '粘贴静态 QRIS 字符串 (00020101...) 以生成二维码',
    qrisImageLabel: '或上传门店 QRIS 图片 (PNG/JPG)',
    uploadQrisBtn: '上传 QRIS 图片',
    removeQrisBtn: '删除图片',
    qrisPreviewTitle: 'QRIS 预览',
    instructionsLabel: '给顾客的付款提示（可选）',
    instructionsPlaceholder: '例如：转账请备注订单号。',
    saveBtn: '保存支付设置',
    savingBtn: '保存中...',
    activeText: '已启用',
    inactiveText: '已停用',
    errMinOne: '至少需要保留一种启用的支付方式。',
    errBankRequired: '开启银行转账时，必须填写银行名称、账号和户名。',
    errQrisRequired: '开启电子钱包 / QRIS 时，请填写账号、QRIS 内容或上传 QRIS 图片。',
    errQrisImageTooBig: 'QRIS 图片过大，请上传较小的图片。',
    savedOk: '门店支付设置已保存并实时同步。',
    saveErr: '保存门店支付设置失败。',
    badgeLoading: '加载中...',
    badgeActiveCount: (n) => `${n} 种已启用`,
    summaryLoading: '正在加载支付方式状态...',
    summaryActive: (methods) => `已启用: ${methods}`,
    summaryNone: '暂无启用方式',
    loadingDetail: '正在加载支付设置...',
    cashShort: '现金',
    bankShort: '银行转账',
    qrisShort: 'QRIS / 电子钱包',
    errReadImg: '读取图片文件失败。',
    errInvalidImg: '图片格式无效。',
    errCanvas: '画布不可用。',
  },
  pt: {
    title: 'Configurações de Pagamento da Loja',
    subtitle:
      'Ative os métodos exibidos no checkout e preencha os dados bancários ou QRIS/carteira digital em tempo real.',
    trialNote:
      'No modo Trial Account, apenas o pagamento em dinheiro está disponível.',
    cashTitle: 'Dinheiro (Pagar no Caixa)',
    cashDesc: 'O cliente envia o pedido e paga em dinheiro no caixa da loja.',
    bankTitle: 'Transferência Bancária',
    bankDesc: 'Exibe os dados bancários da loja para transferências.',
    qrisTitle: 'Carteira Digital / QRIS',
    qrisDesc: 'Exibe o QRIS ou conta digital da loja para pagamento online.',
    bankNameLabel: 'Nome do Banco',
    bankNamePlaceholder: 'Ex.: BCA / Mandiri / BRI',
    bankAccLabel: 'Número da Conta',
    bankAccPlaceholder: 'Ex.: 1234567890',
    bankHolderLabel: 'Titular da Conta',
    bankHolderPlaceholder: 'Ex.: Loja Maju Jaya',
    ewalletProviderLabel: 'Provedor E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Ex.: QRIS / GoPay / OVO',
    ewalletAccLabel: 'Número E-Wallet (Opcional com QRIS)',
    ewalletAccPlaceholder: 'Ex.: 081234567890',
    ewalletNameLabel: 'Nome na E-Wallet',
    ewalletNamePlaceholder: 'Ex.: Loja Maju Jaya',
    qrisMerchantLabel: 'Nome Comercial QRIS',
    qrisMerchantPlaceholder: 'Ex.: MAJU JAYA STORE',
    qrisPayloadLabel: 'Texto QRIS EMV (Opcional)',
    qrisPayloadPlaceholder: 'Cole o texto QRIS estático para gerar o QR automaticamente',
    qrisImageLabel: 'Ou envie a imagem QRIS da loja',
    uploadQrisBtn: 'Enviar Imagem QRIS',
    removeQrisBtn: 'Remover Imagem',
    qrisPreviewTitle: 'Prévia QRIS',
    instructionsLabel: 'Instruções ao Consumidor (Opcional)',
    instructionsPlaceholder: 'Ex.: Informe o código do pedido na transferência.',
    saveBtn: 'Salvar Configurações de Pagamento',
    savingBtn: 'Salvando...',
    activeText: 'Ativo',
    inactiveText: 'Desativado',
    errMinOne: 'Pelo menos um método de pagamento deve permanecer ativo.',
    errBankRequired: 'Preencha banco, conta e titular ao ativar Transferência Bancária.',
    errQrisRequired: 'Informe número e-wallet, código QRIS ou imagem QRIS ao ativar E-Wallet/QRIS.',
    errQrisImageTooBig: 'A imagem QRIS é muito grande.',
    savedOk: 'Configurações de pagamento salvas e sincronizadas em tempo real.',
    saveErr: 'Falha ao salvar configurações de pagamento.',
    badgeLoading: 'Carregando...',
    badgeActiveCount: (n) => `${n} Ativos`,
    summaryLoading: 'Carregando status dos métodos...',
    summaryActive: (methods) => `Ativos: ${methods}`,
    summaryNone: 'Nenhum método ativo',
    loadingDetail: 'Carregando configurações de pagamento...',
    cashShort: 'Dinheiro',
    bankShort: 'Banco',
    qrisShort: 'QRIS / Carteira',
    errReadImg: 'Falha ao ler arquivo de imagem.',
    errInvalidImg: 'Formato de imagem inválido.',
    errCanvas: 'Canvas indisponível.',
  },
  ms: {
    title: 'Tetapan Kaedah Pembayaran Kedai',
    subtitle:
      'Aktifkan kaedah bayaran yang dipaparkan semasa checkout dan lengkapkan akaun bank atau QRIS kedai secara masa nyata.',
    trialNote:
      'Dalam mod Trial Account, hanya bayaran Tunai dibenarkan. Aktifkan kedai rasmi untuk mengurus Bank & QRIS.',
    cashTitle: 'Tunai / Cash (Bayar di Kaunter)',
    cashDesc: 'Pelanggan menghantar pesanan dan membayar tunai di kaunter kedai.',
    bankTitle: 'Pindahan Bank (Transfer Bank)',
    bankDesc: 'Paparkan nombor akaun bank kedai untuk pembayaran pindahan bank.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Paparkan QRIS kedai atau nombor e-wallet untuk bayaran tanpa tunai.',
    bankNameLabel: 'Nama Bank',
    bankNamePlaceholder: 'Contoh: Maybank / CIMB / BCA',
    bankAccLabel: 'Nombor Akaun',
    bankAccPlaceholder: 'Contoh: 1234567890',
    bankHolderLabel: 'Nama Pemegang Akaun',
    bankHolderPlaceholder: 'Contoh: Kedai Maju Jaya',
    ewalletProviderLabel: 'Penyedia E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Contoh: QRIS / DuitNow / Touch n Go / GoPay',
    ewalletAccLabel: 'Nombor E-Wallet (Pilihan jika ada QRIS)',
    ewalletAccPlaceholder: 'Contoh: 0123456789',
    ewalletNameLabel: 'Nama Akaun E-Wallet',
    ewalletNamePlaceholder: 'Contoh: Kedai Maju Jaya',
    qrisMerchantLabel: 'Nama Merchant QRIS',
    qrisMerchantPlaceholder: 'Contoh: KEDAI MAJU JAYA',
    qrisPayloadLabel: 'Teks Payload QRIS (Pilihan)',
    qrisPayloadPlaceholder: 'Tampal teks QRIS statik untuk jana QR automatik',
    qrisImageLabel: 'Atau Muat Naik Gambar QRIS Kedai (PNG/JPG)',
    uploadQrisBtn: 'Muat Naik Gambar QRIS',
    removeQrisBtn: 'Padam Gambar',
    qrisPreviewTitle: 'Pratonton QRIS',
    instructionsLabel: 'Nota Pembayaran Pelanggan (Pilihan)',
    instructionsPlaceholder: 'Contoh: Sila masukkan nombor pesanan pada rujukan bayaran.',
    saveBtn: 'Simpan Tetapan Pembayaran',
    savingBtn: 'Menyimpan...',
    activeText: 'Aktif',
    inactiveText: 'Tidak Aktif',
    errMinOne: 'Sekurang-kurangnya satu kaedah pembayaran mesti aktif.',
    errBankRequired: 'Nama bank, nombor akaun, dan nama pemegang wajib diisi apabila Pindahan Bank aktif.',
    errQrisRequired: 'Isi nombor e-wallet, teks QRIS, atau muat naik gambar QRIS apabila E-Wallet/QRIS aktif.',
    errQrisImageTooBig: 'Saiz gambar QRIS terlalu besar. Pilih gambar yang lebih kecil.',
    savedOk: 'Tetapan pembayaran kedai berjaya disimpan dan disegerakkan secara masa nyata.',
    saveErr: 'Gagal menyimpan tetapan pembayaran kedai.',
    badgeLoading: 'Memuatkan...',
    badgeActiveCount: (n) => `${n} Kaedah Aktif`,
    summaryLoading: 'Memuatkan status kaedah pembayaran...',
    summaryActive: (methods) => `Aktif: ${methods}`,
    summaryNone: 'Tiada kaedah aktif',
    loadingDetail: 'Memuatkan tetapan pembayaran...',
    cashShort: 'Tunai',
    bankShort: 'Bank',
    qrisShort: 'QRIS / E-Wallet',
    errReadImg: 'Gagal membaca fail gambar.',
    errInvalidImg: 'Format gambar tidak sah.',
    errCanvas: 'Canvas tidak tersedia.',
  },
};

function compressImageFileToDataUrl(
  file: File,
  errs: { read: string; invalid: string; canvas: string }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(errs.read));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(errs.invalid));
      img.onload = () => {
        const maxDim = 760;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error(errs.canvas));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const jpg = canvas.toDataURL('image/jpeg', 0.82);
        resolve(jpg);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const OwnerPaymentSettingsCard: React.FC<OwnerPaymentSettingsCardProps> = ({
  store,
  ownerToken,
}) => {
  const { language, tr } = useI18n();
  const copy = PAYMENT_SETTINGS_COPY[language] || PAYMENT_SETTINGS_COPY.id;

  const [form, setForm] = useState<StorePaymentSettings>(() =>
    defaultStorePaymentSettingsClient(store.id)
  );
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [generatedQrPreview, setGeneratedQrPreview] = useState<string>('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    dataRepository
      .getStorePaymentSettings(store.id)
      .then((settings) => {
        if (active) setForm(settings);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsub = subscribeStorePaymentSettingsInFirestore(store.id, (remote) => {
      if (!active) return;
      setForm((prev) => {
        const prevMs = Date.parse(prev.updatedAt || '') || 0;
        const remoteMs = Date.parse(remote.updatedAt || '') || 0;
        return remoteMs >= prevMs ? remote : prev;
      });
    });

    return () => {
      active = false;
      unsub();
    };
  }, [store.id]);

  useEffect(() => {
    let cancelled = false;
    if (!form.qrisPayload.trim()) {
      setGeneratedQrPreview('');
      return;
    }
    QRCode.toDataURL(form.qrisPayload.trim(), { width: 220, margin: 1 })
      .then((url) => {
        if (!cancelled) setGeneratedQrPreview(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrPreview('');
      });
    return () => {
      cancelled = true;
    };
  }, [form.qrisPayload]);

  const handleUploadQrisImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        read: copy.errReadImg,
        invalid: copy.errInvalidImg,
        canvas: copy.errCanvas,
      });
      if (dataUrl.length > 260_000) {
        setStatusMsg({ type: 'err', text: copy.errQrisImageTooBig });
        return;
      }
      setForm((prev) => ({ ...prev, qrisImageUrl: dataUrl }));
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message ? tr(err.message) : copy.errQrisImageTooBig });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (!form.cashEnabled && !form.bankTransferEnabled && !form.ewalletQrisEnabled) {
      setStatusMsg({ type: 'err', text: copy.errMinOne });
      return;
    }

    if (
      form.bankTransferEnabled &&
      (!form.bankName.trim() || !form.bankAccountNumber.trim() || !form.bankAccountHolder.trim())
    ) {
      setStatusMsg({ type: 'err', text: copy.errBankRequired });
      return;
    }

    if (
      form.ewalletQrisEnabled &&
      !form.ewalletAccountNumber.trim() &&
      !form.qrisPayload.trim() &&
      !form.qrisImageUrl.trim()
    ) {
      setStatusMsg({ type: 'err', text: copy.errQrisRequired });
      return;
    }

    setSaving(true);
    try {
      const saved = await dataRepository.saveStorePaymentSettings(
        store.id,
        ownerToken,
        form,
        store
      );
      setForm(saved);
      setStatusMsg({ type: 'ok', text: copy.savedOk });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message ? tr(err.message) : copy.saveErr });
    } finally {
      setSaving(false);
    }
  };

  const activeMethodsList = [
    form.cashEnabled ? copy.cashShort : null,
    form.bankTransferEnabled ? copy.bankShort : null,
    form.ewalletQrisEnabled ? copy.qrisShort : null,
  ].filter(Boolean) as string[];

  return (
    <OwnerAccordionCard
      isOpen={isOpen}
      onToggle={() => setIsOpen((v) => !v)}
      icon={<QrCode className="w-5 h-5" />}
      iconContainerClassName="bg-[#ECFDF5] border border-emerald-200 text-emerald-700"
      title={copy.title}
      badge={
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
          {loading ? copy.badgeLoading : copy.badgeActiveCount(activeMethodsList.length)}
        </span>
      }
      summary={
        loading
          ? copy.summaryLoading
          : activeMethodsList.length > 0
            ? copy.summaryActive(activeMethodsList.join(' · '))
            : copy.summaryNone
      }
    >
      <p className="text-xs sm:text-sm text-[#475569]">{copy.subtitle}</p>

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          <span>{copy.loadingDetail}</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {statusMsg && (
            <div
              role="status"
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {statusMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* 3 Toggle Metode Pembayaran */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Cash */}
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, cashEnabled: !prev.cashEnabled }))}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.cashEnabled
                  ? 'bg-[#ECFDF5] border-emerald-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  {copy.cashTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.cashEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.cashEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.cashDesc}</p>
            </button>

            {/* Transfer Bank */}
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, bankTransferEnabled: !prev.bankTransferEnabled }))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.bankTransferEnabled
                  ? 'bg-[#E0F2FE] border-sky-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <Building2 className="w-4 h-4 text-[#0284C7]" />
                  {copy.bankTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.bankTransferEnabled
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.bankTransferEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.bankDesc}</p>
            </button>

            {/* E-Wallet / QRIS */}
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, ewalletQrisEnabled: !prev.ewalletQrisEnabled }))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.ewalletQrisEnabled
                  ? 'bg-[#FEF9C3]/80 border-amber-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <QrCode className="w-4 h-4 text-amber-700" />
                  {copy.qrisTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.ewalletQrisEnabled
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.ewalletQrisEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.qrisDesc}</p>
            </button>
          </div>

          {/* Detail Rekening Transfer Bank */}
          {form.bankTransferEnabled && (
            <div className="rounded-2xl border border-sky-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0369A1] uppercase tracking-wide">
                <Building2 className="w-4 h-4" />
                <span>{copy.bankTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankNameLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankName}
                    onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
                    placeholder={copy.bankNamePlaceholder}
                    maxLength={80}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankAccLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankAccountNumber: e.target.value }))
                    }
                    placeholder={copy.bankAccPlaceholder}
                    maxLength={64}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white font-mono text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankHolderLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankAccountHolder}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankAccountHolder: e.target.value }))
                    }
                    placeholder={copy.bankHolderPlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Detail E-Wallet & QRIS */}
          {form.ewalletQrisEnabled && (
            <div className="rounded-2xl border border-amber-200 bg-[#FFFDF5] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 uppercase tracking-wide">
                <QrCode className="w-4 h-4" />
                <span>{copy.qrisTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletProviderLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletProvider}
                    onChange={(e) => setForm((p) => ({ ...p, ewalletProvider: e.target.value }))}
                    placeholder={copy.ewalletProviderPlaceholder}
                    maxLength={80}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletAccLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletAccountNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ewalletAccountNumber: e.target.value }))
                    }
                    placeholder={copy.ewalletAccPlaceholder}
                    maxLength={64}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white font-mono text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletNameLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletAccountName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ewalletAccountName: e.target.value }))
                    }
                    placeholder={copy.ewalletNamePlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.qrisMerchantLabel}
                  </label>
                  <input
                    type="text"
                    value={form.qrisMerchantName}
                    onChange={(e) => setForm((p) => ({ ...p, qrisMerchantName: e.target.value }))}
                    placeholder={copy.qrisMerchantPlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.qrisPayloadLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={form.qrisPayload}
                    onChange={(e) => setForm((p) => ({ ...p, qrisPayload: e.target.value }))}
                    placeholder={copy.qrisPayloadPlaceholder}
                    maxLength={1024}
                    className="w-full px-3.5 py-2 rounded-2xl border border-amber-200 bg-white font-mono text-xs text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#1E293B]">
                    {copy.qrisImageLabel}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[40px] px-4 py-2 rounded-full bg-white border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{copy.uploadQrisBtn}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadQrisImage}
                        className="sr-only"
                      />
                    </label>
                    {form.qrisImageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, qrisImageUrl: '' }))}
                        className="min-h-[40px] px-3.5 py-2 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{copy.removeQrisBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {(form.qrisImageUrl || generatedQrPreview) && (
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  {form.qrisImageUrl && (
                    <div className="p-2.5 rounded-2xl bg-white border border-amber-200 text-center">
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                        {copy.qrisPreviewTitle}
                      </p>
                      <img
                        src={form.qrisImageUrl}
                        alt="QRIS Toko"
                        className="w-36 h-36 object-contain rounded-xl mx-auto"
                      />
                    </div>
                  )}
                  {generatedQrPreview && !form.qrisImageUrl && (
                    <div className="p-2.5 rounded-2xl bg-white border border-amber-200 text-center">
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                        {copy.qrisPreviewTitle}
                      </p>
                      <img
                        src={generatedQrPreview}
                        alt="QRIS Generated"
                        className="w-36 h-36 object-contain rounded-xl mx-auto"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Catatan Pembayaran Konsumen */}
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              {copy.instructionsLabel}
            </label>
            <input
              type="text"
              value={form.paymentInstructions}
              onChange={(e) => setForm((p) => ({ ...p, paymentInstructions: e.target.value }))}
              placeholder={copy.instructionsPlaceholder}
              maxLength={400}
              className="w-full min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F8FAFC] text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm btn-pastel-spring"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? copy.savingBtn : copy.saveBtn}</span>
            </button>
          </div>
        </form>
      )}
    </OwnerAccordionCard>
  );
};
