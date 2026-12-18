import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Loader2,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { formatRupiah, normalizeServiceFeeConfig } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { toFriendlyErrorMessage } from '../services/apiClient';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import { triggerSprinterOrderNotification } from '../services/notificationTrigger';
import {
  formatStoreDisplayOrderNumber,
  getOrderDisplayNumber,
} from '../utils/orderNumber';
import {
  defaultStorePaymentSettingsClient,
  subscribeSingleOrderInFirestore,
  subscribeStorePaymentSettingsInFirestore,
} from '../services/firestoreSync';
import type {
  CartItem,
  CustomerOrderInfo,
  PaymentMethodId,
  SalesOrderRecord,
  ServiceFeeConfig,
  StorePaymentSettings,
  StorePublicInfo,
} from '../types';
import { saveTrackedConsumerReceipt } from '../storage/consumerTracker';
import {
  dispatchLocalStoreSync,
  STORE_SYNC_WINDOW_EVENT,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { ConsumerOrderTrackerSection } from './ConsumerOrderTrackerSection';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { ProductVisual } from './ProductVisual';

const CHECKOUT_COPY: Record<
  AppLanguage,
  {
    nameRequired: string;
    waInvalid: string;
    noBrand: string;
    submitFail: string;
    backToCatalog: string;
    step1Title: string;
    step1Subtitle: string;
    step1CardTitle: string;
    step1CardDesc: string;
    nameLabel: string;
    namePlaceholder: string;
    waLabel: string;
    waPlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    continueBtn: string;
    step2Title: string;
    orderNoLabel: string;
    orderDetailsHeader: string;
    itemsSelected: string;
    customerNameLabel: string;
    customerNoteLabel: string;
    editDataBtn: string;
    emptyCartTitle: string;
    emptyCartDesc: string;
    variantLabel: string;
    perUnit: string;
    decQtyAria: string;
    incQtyAria: string;
    removeAria: string;
    subtotalCol: string;
    subtotalProducts: string;
    subtotalProductsSimple: string;
    serviceFeeRow: string;
    serviceFeeDesc: string;
    totalAmountLabel: string;
    sentToIncoming: string;
    actionMenuAria: string;
    addMoreBtn: string;
    submittingBtn: string;
    submitBtn: string;
    paySectionTitle: string;
    paySectionSubtitle: string;
    payNoMethodTitle: string;
    payNoMethodDesc: string;
    payTrialCashOnly: string;
    payCashLabel: string;
    payCashDesc: string;
    payBankLabel: string;
    payBankDesc: string;
    payQrisLabel: string;
    payQrisDesc: string;
    payRequiredErr: string;
    cashConfirmedBadge: string;
    cashConfirmedTitle: string;
    cashConfirmedDesc: string;
    onlineWaitingBadge: string;
    onlineWaitingTitle: string;
    onlineWaitingDesc: string;
    onlinePaidBadge: string;
    onlinePaidTitle: string;
    onlinePaidDesc: string;
    onlineExpiredTitle: string;
    onlineExpiredDesc: string;
    copyBtn: string;
    copiedBtn: string;
    checkStatusBtn: string;
    checkingStatusBtn: string;
    continueDoneBtn: string;
    changePaymentBtn: string;
    payRefLabel: string;
    payTargetBankLabel: string;
    payAccHolderLabel: string;
    payExpiresInLabel: string;
    payInstructionsLabel: string;
    paySubmitOnlineBtn: string;
  }
> = {
  id: {
    nameRequired: 'Nama konsumen wajib diisi.',
    waInvalid: 'Masukkan nomor WhatsApp yang valid (minimal 8 angka).',
    noBrand: 'Tanpa Merek',
    submitFail: 'Gagal mengirim pesanan ke toko. Silakan coba lagi.',
    backToCatalog: 'Kembali ke Katalog',
    step1Title: 'Biodata Konsumen',
    step1Subtitle: '{{store}} · {{count}} produk siap dipesan',
    step1CardTitle: 'Isi Data Pemesan Sebelum Order',
    step1CardDesc:
      'Masukkan nama dan nomor WhatsApp Anda agar pegawai toko dapat memberi info saat barang selesai disiapkan.',
    nameLabel: 'Nama Konsumen',
    namePlaceholder: 'Contoh: Ibu Rina',
    waLabel: 'Nomor WhatsApp',
    waPlaceholder: 'Contoh: 081234567890',
    noteLabel: 'Catatan untuk Pegawai Toko (Opsional)',
    notePlaceholder: 'Contoh: Bungkus kado / ambil di kasir depan',
    continueBtn: 'Lanjut ke Rincian Belanja',
    step2Title: 'Rincian Total Belanja',
    orderNoLabel: 'No. Order',
    orderDetailsHeader: 'Rincian Pesanan Konsumen',
    itemsSelected: '{{count}} barang dipilih',
    customerNameLabel: 'Nama Pemesan',
    customerNoteLabel: 'Catatan Tambahan',
    editDataBtn: 'Ubah Data',
    emptyCartTitle: 'Belum ada produk dalam daftar belanja',
    emptyCartDesc:
      'Sentuh tombol Tambahan Belanja di bawah untuk memilih produk dari katalog.',
    variantLabel: 'Varian:',
    perUnit: 'satuan',
    decQtyAria: 'Kurangi jumlah',
    incQtyAria: 'Tambah jumlah',
    removeAria: 'Hapus',
    subtotalCol: 'Subtotal',
    subtotalProducts: 'Subtotal Produk ({{count}} barang)',
    subtotalProductsSimple: 'Subtotal Produk',
    serviceFeeRow: 'Biaya Layanan Aplikasi',
    serviceFeeDesc: 'Berlaku per transaksi untuk Cash, Transfer Bank, & E-Wallet',
    totalAmountLabel: 'Total Keseluruhan',
    sentToIncoming: 'Pesanan akan langsung dikirim ke daftar Orderan Masuk pegawai {{store}}',
    actionMenuAria: 'Menu Aksi Belanja',
    addMoreBtn: 'Tambahan Belanja',
    submittingBtn: 'Mengirim...',
    submitBtn: 'Submit Order',
    paySectionTitle: 'Pilih Metode Pembayaran',
    paySectionSubtitle: 'Metode aktif diatur langsung oleh pemilik toko secara real-time.',
    payNoMethodTitle: 'Belum ada metode pembayaran aktif',
    payNoMethodDesc: 'Pemilik toko belum mengaktifkan metode pembayaran. Hubungi kasir toko.',
    payTrialCashOnly: 'Mode Trial Account hanya mengaktifkan pembayaran Cash di kasir.',
    payCashLabel: 'Cash (Bayar di Kasir)',
    payCashDesc: 'Order dikirim ke kasir · bayar tunai saat mengambil pesanan.',
    payBankLabel: 'Transfer Bank',
    payBankDesc: 'Transfer ke rekening toko lalu tunggu verifikasi otomatis.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'Scan QRIS atau transfer ke e-wallet toko.',
    payRequiredErr: 'Pilih metode pembayaran yang tersedia terlebih dahulu.',
    cashConfirmedBadge: 'Menunggu Bayar Tunai di Kasir',
    cashConfirmedTitle: 'Pesanan Tunai Berhasil Dikirim!',
    cashConfirmedDesc:
      'Silakan menuju kasir toko untuk melakukan pembayaran tunai sesuai total belanja.',
    onlineWaitingBadge: 'Menunggu Pembayaran Online',
    onlineWaitingTitle: 'Selesaikan Pembayaran Anda',
    onlineWaitingDesc:
      'Lakukan pembayaran sesuai rincian di bawah. Halaman ini otomatis berubah menjadi LUNAS begitu pembayaran terverifikasi.',
    onlinePaidBadge: 'LUNAS · Pembayaran Terverifikasi',
    onlinePaidTitle: 'Pembayaran Online Berhasil!',
    onlinePaidDesc:
      'Terima kasih! Pembayaran Anda sudah terverifikasi LUNAS dan pesanan sedang disiapkan oleh toko.',
    onlineExpiredTitle: 'Waktu Pembayaran Online Berakhir',
    onlineExpiredDesc:
      'Sesi pembayaran untuk nomor order ini sudah kedaluwarsa atau gagal. Silakan buat ulang pesanan atau pilih metode lain.',
    copyBtn: 'Salin',
    copiedBtn: 'Disalin',
    checkStatusBtn: 'Cek Status Pembayaran',
    checkingStatusBtn: 'Mengecek...',
    continueDoneBtn: 'Selesai & Lanjutkan',
    changePaymentBtn: 'Pilih Metode Pembayaran Lain',
    payRefLabel: 'Kode Referensi',
    payTargetBankLabel: 'Rekening Tujuan',
    payAccHolderLabel: 'Atas Nama',
    payExpiresInLabel: 'Batas Waktu',
    payInstructionsLabel: 'Instruksi Pembayaran',
    paySubmitOnlineBtn: 'Lanjut ke Pembayaran',
  },
  zh: {
    nameRequired: '请填写顾客姓名。',
    waInvalid: '请输入有效的 WhatsApp 号码（至少 8 位数字）。',
    noBrand: '无品牌',
    submitFail: '发送订单至门店失败，请重试。',
    backToCatalog: '返回目录',
    step1Title: '顾客信息',
    step1Subtitle: '{{store}} · {{count}} 件商品待下单',
    step1CardTitle: '下单前填写联系信息',
    step1CardDesc: '请输入您的姓名与 WhatsApp 号码，方便店员在商品备妥后第一时间通知您。',
    nameLabel: '顾客姓名',
    namePlaceholder: '例如：林女士',
    waLabel: 'WhatsApp 号码',
    waPlaceholder: '例如：081234567890',
    noteLabel: '给店员的备注（选填）',
    notePlaceholder: '例如：礼品包装 / 前台收银自取',
    continueBtn: '继续查看购物明细',
    step2Title: '购物费用明细',
    orderNoLabel: '订单号',
    orderDetailsHeader: '顾客订单详情',
    itemsSelected: '已选 {{count}} 件商品',
    customerNameLabel: '下单人姓名',
    customerNoteLabel: '补充备注',
    editDataBtn: '修改信息',
    emptyCartTitle: '购物清单中暂无商品',
    emptyCartDesc: '点击下方“继续加购”按钮，从目录中选择所需商品。',
    variantLabel: '款式：',
    perUnit: '件',
    decQtyAria: '减少数量',
    incQtyAria: '增加数量',
    removeAria: '删除',
    subtotalCol: '小计',
    subtotalProducts: '商品小计（{{count}} 件）',
    subtotalProductsSimple: '商品小计',
    serviceFeeRow: '应用服务费',
    serviceFeeDesc: '适用于现金、银行转账及电子钱包订单',
    totalAmountLabel: '应付总额',
    sentToIncoming: '订单将直接发送至 {{store}} 店员的待接订单列表',
    actionMenuAria: '购物操作菜单',
    addMoreBtn: '继续加购',
    submittingBtn: '正在提交...',
    submitBtn: '提交订单',
    paySectionTitle: '选择付款方式',
    paySectionSubtitle: '可用付款方式由店主实时设置。',
    payNoMethodTitle: '暂无可用付款方式',
    payNoMethodDesc: '店主尚未启用任何付款方式，请联系门店收银员。',
    payTrialCashOnly: '试用账号模式仅支持前台现金支付。',
    payCashLabel: '现金（前台收银支付）',
    payCashDesc: '提交订单后前往门店收银台现金付款。',
    payBankLabel: '银行转账',
    payBankDesc: '转账至门店指定银行账户后等待系统验证。',
    payQrisLabel: '电子钱包 / QRIS',
    payQrisDesc: '扫描 QRIS 二维码或转账至门店电子钱包。',
    payRequiredErr: '请先选择可用的付款方式。',
    cashConfirmedBadge: '等待前台现金付款',
    cashConfirmedTitle: '现金订单已成功发送！',
    cashConfirmedDesc: '请前往门店收银台按应付总额完成现金付款。',
    onlineWaitingBadge: '等待在线付款',
    onlineWaitingTitle: '请完成您的付款',
    onlineWaitingDesc: '请按下方信息付款。款项验证成功后，此页面将自动显示已付清。',
    onlinePaidBadge: '已付清 · 验证成功',
    onlinePaidTitle: '在线付款成功！',
    onlinePaidDesc: '感谢您！您的付款已确认付清，门店正在为您备货。',
    onlineExpiredTitle: '在线付款已超时或失败',
    onlineExpiredDesc: '当前订单付款会话已过期。您可以返回选择其他付款方式重新提交。',
    copyBtn: '复制',
    copiedBtn: '已复制',
    checkStatusBtn: '检查付款状态',
    checkingStatusBtn: '检查中...',
    continueDoneBtn: '完成并继续',
    changePaymentBtn: '更换付款方式',
    payRefLabel: '参考编号',
    payTargetBankLabel: '收款账户',
    payAccHolderLabel: '户名',
    payExpiresInLabel: '剩余时间',
    payInstructionsLabel: '付款说明',
    paySubmitOnlineBtn: '前往付款',
  },
  en: {
    nameRequired: 'Customer name is required.',
    waInvalid: 'Please enter a valid WhatsApp number (at least 8 digits).',
    noBrand: 'Unbranded',
    submitFail: 'Failed to submit order to store. Please try again.',
    backToCatalog: 'Back to Catalog',
    step1Title: 'Customer Details',
    step1Subtitle: '{{store}} · {{count}} items ready to order',
    step1CardTitle: 'Enter Customer Details Before Ordering',
    step1CardDesc:
      'Enter your name and WhatsApp number so store staff can notify you once your items are ready.',
    nameLabel: 'Customer Name',
    namePlaceholder: 'Example: Mrs. Sarah',
    waLabel: 'WhatsApp Number',
    waPlaceholder: 'Example: 081234567890',
    noteLabel: 'Note for Store Staff (Optional)',
    notePlaceholder: 'Example: Gift wrap / pickup at front cashier',
    continueBtn: 'Continue to Order Summary',
    step2Title: 'Total Purchase Summary',
    orderNoLabel: 'Order No.',
    orderDetailsHeader: 'Customer Order Details',
    itemsSelected: '{{count}} items selected',
    customerNameLabel: 'Customer Name',
    customerNoteLabel: 'Additional Note',
    editDataBtn: 'Edit Info',
    emptyCartTitle: 'No products in your shopping list yet',
    emptyCartDesc: 'Tap Add More Items below to choose products from the catalog.',
    variantLabel: 'Variant:',
    perUnit: 'unit',
    decQtyAria: 'Decrease quantity',
    incQtyAria: 'Increase quantity',
    removeAria: 'Remove',
    subtotalCol: 'Subtotal',
    subtotalProducts: 'Products Subtotal ({{count}} items)',
    subtotalProductsSimple: 'Products Subtotal',
    serviceFeeRow: 'Application Service Fee',
    serviceFeeDesc: 'Applies per transaction for Cash, Bank Transfer, & E-Wallet',
    totalAmountLabel: 'Total Amount',
    sentToIncoming: 'Order will be sent directly to {{store}} staff Incoming Orders',
    actionMenuAria: 'Checkout Action Menu',
    addMoreBtn: 'Add More Items',
    submittingBtn: 'Submitting...',
    submitBtn: 'Submit Order',
    paySectionTitle: 'Choose Payment Method',
    paySectionSubtitle: 'Active methods are managed live by the store owner.',
    payNoMethodTitle: 'No active payment methods',
    payNoMethodDesc: 'The store owner has not enabled any payment method yet. Please ask store staff.',
    payTrialCashOnly: 'Trial Account mode only supports Cash payment at the cashier.',
    payCashLabel: 'Cash (Pay at Cashier)',
    payCashDesc: 'Send order to cashier and pay in cash when collecting.',
    payBankLabel: 'Bank Transfer',
    payBankDesc: 'Transfer to store bank account and wait for verification.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'Scan QRIS or transfer to the store e-wallet.',
    payRequiredErr: 'Please select an available payment method first.',
    cashConfirmedBadge: 'Waiting for Cash Payment',
    cashConfirmedTitle: 'Cash Order Submitted!',
    cashConfirmedDesc: 'Please proceed to the store cashier to pay the total amount in cash.',
    onlineWaitingBadge: 'Waiting for Online Payment',
    onlineWaitingTitle: 'Complete Your Payment',
    onlineWaitingDesc:
      'Pay according to the details below. This screen updates automatically to PAID once verified.',
    onlinePaidBadge: 'PAID · Payment Verified',
    onlinePaidTitle: 'Online Payment Successful!',
    onlinePaidDesc: 'Thank you! Your payment is verified PAID and the store is preparing your order.',
    onlineExpiredTitle: 'Payment Session Expired',
    onlineExpiredDesc:
      'This payment session expired or failed. Please choose another payment method to try again.',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    checkStatusBtn: 'Check Payment Status',
    checkingStatusBtn: 'Checking...',
    continueDoneBtn: 'Finish & Continue',
    changePaymentBtn: 'Choose Another Method',
    payRefLabel: 'Payment Ref',
    payTargetBankLabel: 'Destination Account',
    payAccHolderLabel: 'Account Holder',
    payExpiresInLabel: 'Time Left',
    payInstructionsLabel: 'Payment Instructions',
    paySubmitOnlineBtn: 'Proceed to Payment',
  },
  de: {
    nameRequired: 'Kundenname ist erforderlich.',
    waInvalid: 'Bitte geben Sie eine gültige WhatsApp-Nummer ein (mind. 8 Ziffern).',
    noBrand: 'Ohne Marke',
    submitFail: 'Bestellung konnte nicht an das Geschäft gesendet werden. Bitte erneut versuchen.',
    backToCatalog: 'Zurück zum Katalog',
    step1Title: 'Kundendaten',
    step1Subtitle: '{{store}} · {{count}} Artikel bestellbereit',
    step1CardTitle: 'Kontaktdaten vor der Bestellung eingeben',
    step1CardDesc:
      'Geben Sie Namen und WhatsApp-Nummer an, damit das Personal Sie benachrichtigen kann, sobald alles bereit ist.',
    nameLabel: 'Kundenname',
    namePlaceholder: 'Beispiel: Frau Anna',
    waLabel: 'WhatsApp-Nummer',
    waPlaceholder: 'Beispiel: 081234567890',
    noteLabel: 'Hinweis für das Personal (Optional)',
    notePlaceholder: 'Beispiel: Als Geschenk verpacken / Abholung an der Kasse',
    continueBtn: 'Weiter zur Bestellübersicht',
    step2Title: 'Gesamtübersicht',
    orderNoLabel: 'Bestell-Nr.',
    orderDetailsHeader: 'Bestelldetails',
    itemsSelected: '{{count}} Artikel ausgewählt',
    customerNameLabel: 'Kundenname',
    customerNoteLabel: 'Zusätzlicher Hinweis',
    editDataBtn: 'Daten ändern',
    emptyCartTitle: 'Noch keine Artikel in der Einkaufsliste',
    emptyCartDesc: 'Tippen Sie unten auf Mehr hinzufügen, um Produkte aus dem Katalog zu wählen.',
    variantLabel: 'Variante:',
    perUnit: 'Stk.',
    decQtyAria: 'Menge verringern',
    incQtyAria: 'Menge erhöhen',
    removeAria: 'Entfernen',
    subtotalCol: 'Zwischensumme',
    subtotalProducts: 'Warenwert ({{count}} Artikel)',
    subtotalProductsSimple: 'Warenwert',
    serviceFeeRow: 'App-Servicegebühr',
    serviceFeeDesc: 'Gilt pro Transaktion für Bar, Banküberweisung & E-Wallet',
    totalAmountLabel: 'Gesamtbetrag',
    sentToIncoming: 'Die Bestellung wird direkt an {{store}} (Eingehende Bestellungen) gesendet',
    actionMenuAria: 'Einkaufsaktionen',
    addMoreBtn: 'Mehr hinzufügen',
    submittingBtn: 'Wird gesendet...',
    submitBtn: 'Bestellung absenden',
    paySectionTitle: 'Zahlungsmethode wählen',
    paySectionSubtitle: 'Aktive Methoden werden live vom Geschäftsinhaber verwaltet.',
    payNoMethodTitle: 'Keine aktive Zahlungsmethode',
    payNoMethodDesc: 'Der Inhaber hat noch keine Zahlungsmethode aktiviert. Bitte an der Kasse fragen.',
    payTrialCashOnly: 'Im Testkonto-Modus ist nur Barzahlung an der Kasse möglich.',
    payCashLabel: 'Barzahlung (An der Kasse)',
    payCashDesc: 'Bestellung wird an die Kasse gesendet · bar bezahlen bei Abholung.',
    payBankLabel: 'Banküberweisung',
    payBankDesc: 'Auf das Geschäftskonto überweisen und Bestätigung abwarten.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'QRIS scannen oder an das E-Wallet des Geschäfts senden.',
    payRequiredErr: 'Bitte wählen Sie zuerst eine verfügbare Zahlungsmethode.',
    cashConfirmedBadge: 'Wartet auf Barzahlung an der Kasse',
    cashConfirmedTitle: 'Barbestellung gesendet!',
    cashConfirmedDesc: 'Bitte gehen Sie zur Kasse, um den Gesamtbetrag bar zu bezahlen.',
    onlineWaitingBadge: 'Wartet auf Online-Zahlung',
    onlineWaitingTitle: 'Schließen Sie Ihre Zahlung ab',
    onlineWaitingDesc:
      'Zahlen Sie gemäß den Angaben unten. Diese Seite wechselt nach Prüfung automatisch auf BEZAHLT.',
    onlinePaidBadge: 'BEZAHLT · Zahlung bestätigt',
    onlinePaidTitle: 'Online-Zahlung erfolgreich!',
    onlinePaidDesc: 'Vielen Dank! Ihre Zahlung wurde bestätigt und das Geschäft bereitet Ihre Bestellung vor.',
    onlineExpiredTitle: 'Zahlungssitzung abgelaufen',
    onlineExpiredDesc:
      'Diese Zahlungssitzung ist abgelaufen oder fehlgeschlagen. Bitte wählen Sie eine andere Methode.',
    copyBtn: 'Kopieren',
    copiedBtn: 'Kopiert',
    checkStatusBtn: 'Zahlungsstatus prüfen',
    checkingStatusBtn: 'Wird geprüft...',
    continueDoneBtn: 'Fertig & Weiter',
    changePaymentBtn: 'Andere Methode wählen',
    payRefLabel: 'Referenzcode',
    payTargetBankLabel: 'Zielkonto',
    payAccHolderLabel: 'Kontoinhaber',
    payExpiresInLabel: 'Restzeit',
    payInstructionsLabel: 'Zahlungshinweise',
    paySubmitOnlineBtn: 'Weiter zur Zahlung',
  },
  vi: {
    nameRequired: 'Vui lòng nhập tên khách hàng.',
    waInvalid: 'Vui lòng nhập số WhatsApp hợp lệ (tối thiểu 8 chữ số).',
    noBrand: 'Không thương hiệu',
    submitFail: 'Không thể gửi đơn đến cửa hàng. Vui lòng thử lại.',
    backToCatalog: 'Quay lại Danh mục',
    step1Title: 'Thông tin khách hàng',
    step1Subtitle: '{{store}} · {{count}} sản phẩm sẵn sàng đặt',
    step1CardTitle: 'Điền thông tin trước khi đặt hàng',
    step1CardDesc:
      'Nhập tên và số WhatsApp để nhân viên cửa hàng thông báo khi hàng đã chuẩn bị xong.',
    nameLabel: 'Tên khách hàng',
    namePlaceholder: 'Ví dụ: Chị Lan',
    waLabel: 'Số WhatsApp',
    waPlaceholder: 'Ví dụ: 081234567890',
    noteLabel: 'Ghi chú cho nhân viên (Tùy chọn)',
    notePlaceholder: 'Ví dụ: Gói quà / nhận tại quầy thu ngân',
    continueBtn: 'Tiếp tục xem chi tiết đơn',
    step2Title: 'Tổng chi tiết mua sắm',
    orderNoLabel: 'Mã đơn',
    orderDetailsHeader: 'Chi tiết đơn hàng',
    itemsSelected: 'Đã chọn {{count}} món',
    customerNameLabel: 'Tên người đặt',
    customerNoteLabel: 'Ghi chú thêm',
    editDataBtn: 'Sửa thông tin',
    emptyCartTitle: 'Chưa có sản phẩm nào trong giỏ hàng',
    emptyCartDesc: 'Nhấn nút Thêm sản phẩm bên dưới để chọn hàng từ danh mục.',
    variantLabel: 'Phân loại:',
    perUnit: 'đơn vị',
    decQtyAria: 'Giảm số lượng',
    incQtyAria: 'Tăng số lượng',
    removeAria: 'Xóa',
    subtotalCol: 'Tạm tính',
    subtotalProducts: 'Tạm tính sản phẩm ({{count}} món)',
    subtotalProductsSimple: 'Tạm tính sản phẩm',
    serviceFeeRow: 'Phí dịch vụ ứng dụng',
    serviceFeeDesc: 'Áp dụng mỗi giao dịch cho Tiền mặt, Ngân hàng & Ví điện tử',
    totalAmountLabel: 'Tổng thanh toán',
    sentToIncoming: 'Đơn sẽ được gửi thẳng tới mục Đơn mới của nhân viên {{store}}',
    actionMenuAria: 'Menu thao tác mua sắm',
    addMoreBtn: 'Thêm sản phẩm',
    submittingBtn: 'Đang gửi...',
    submitBtn: 'Gửi đơn hàng',
    paySectionTitle: 'Chọn phương thức thanh toán',
    paySectionSubtitle: 'Phương thức khả dụng do chủ cửa hàng bật theo thời gian thực.',
    payNoMethodTitle: 'Chưa có phương thức thanh toán nào',
    payNoMethodDesc: 'Chủ cửa hàng chưa bật phương thức thanh toán. Vui lòng hỏi thu ngân.',
    payTrialCashOnly: 'Chế độ Dùng thử chỉ hỗ trợ thanh toán Tiền mặt tại quầy.',
    payCashLabel: 'Tiền mặt (Trả tại quầy)',
    payCashDesc: 'Gửi đơn đến thu ngân và trả tiền mặt khi nhận hàng.',
    payBankLabel: 'Chuyển khoản ngân hàng',
    payBankDesc: 'Chuyển khoản vào tài khoản cửa hàng và chờ xác nhận.',
    payQrisLabel: 'Ví điện tử / QRIS',
    payQrisDesc: 'Quét mã QRIS hoặc chuyển vào ví điện tử của cửa hàng.',
    payRequiredErr: 'Vui lòng chọn phương thức thanh toán trước.',
    cashConfirmedBadge: 'Chờ thanh toán tiền mặt tại quầy',
    cashConfirmedTitle: 'Đã gửi đơn tiền mặt thành công!',
    cashConfirmedDesc: 'Vui lòng đến quầy thu ngân cửa hàng để thanh toán đúng tổng số tiền.',
    onlineWaitingBadge: 'Chờ thanh toán trực tuyến',
    onlineWaitingTitle: 'Hoàn tất thanh toán của bạn',
    onlineWaitingDesc:
      'Thanh toán theo thông tin bên dưới. Màn hình tự động cập nhật ĐÃ THANH TOÁN khi xác nhận xong.',
    onlinePaidBadge: 'ĐÃ THANH TOÁN · Đã xác minh',
    onlinePaidTitle: 'Thanh toán trực tuyến thành công!',
    onlinePaidDesc: 'Cảm ơn bạn! Thanh toán đã được xác nhận và cửa hàng đang chuẩn bị đơn.',
    onlineExpiredTitle: 'Hết thời gian thanh toán',
    onlineExpiredDesc:
      'Phiên thanh toán đã hết hạn hoặc thất bại. Vui lòng chọn phương thức khác.',
    copyBtn: 'Sao chép',
    copiedBtn: 'Đã chép',
    checkStatusBtn: 'Kiểm tra trạng thái',
    checkingStatusBtn: 'Đang kiểm tra...',
    continueDoneBtn: 'Hoàn tất & Tiếp tục',
    changePaymentBtn: 'Chọn phương thức khác',
    payRefLabel: 'Mã tham chiếu',
    payTargetBankLabel: 'Tài khoản nhận',
    payAccHolderLabel: 'Chủ tài khoản',
    payExpiresInLabel: 'Thời gian còn lại',
    payInstructionsLabel: 'Hướng dẫn thanh toán',
    paySubmitOnlineBtn: 'Tiến hành thanh toán',
  },
  tl: {
    nameRequired: 'Kinakailangan ang pangalan ng mamimili.',
    waInvalid: 'Maglagay ng valid na numero ng WhatsApp (hindi bababa sa 8 digit).',
    noBrand: 'Walang Tatak',
    submitFail: 'Nabigong ipadala ang order sa tindahan. Pakisubukan muli.',
    backToCatalog: 'Bumalik sa Katalogo',
    step1Title: 'Detalye ng Mamimili',
    step1Subtitle: '{{store}} · {{count}} produkto ang handang i-order',
    step1CardTitle: 'Ilagay ang Impormasyon Bago Mag-order',
    step1CardDesc:
      'Ilagay ang iyong pangalan at WhatsApp number para maabisuhan ka ng staff kapag handa na ang mga gamit.',
    nameLabel: 'Pangalan ng Mamimili',
    namePlaceholder: 'Halimbawa: Gng. Maria',
    waLabel: 'Numero ng WhatsApp',
    waPlaceholder: 'Halimbawa: 081234567890',
    noteLabel: 'Paalala sa Staff ng Tindahan (Opsyonal)',
    notePlaceholder: 'Halimbawa: Pabalot na pangregalo / kunin sa kahera',
    continueBtn: 'Magpatuloy sa Buod ng Order',
    step2Title: 'Kabuuang Buod ng Binibili',
    orderNoLabel: 'Order Blg.',
    orderDetailsHeader: 'Mga Detalye ng Order',
    itemsSelected: '{{count}} napiling gamit',
    customerNameLabel: 'Pangalan ng Umorder',
    customerNoteLabel: 'Karagdagang Paalala',
    editDataBtn: 'Baguhin',
    emptyCartTitle: 'Wala pang produkto sa listahan ng binibili',
    emptyCartDesc: 'Pindutin ang Dagdagan pa sa ibaba upang pumili ng produkto sa katalogo.',
    variantLabel: 'Uri:',
    perUnit: 'piraso',
    decQtyAria: 'Bawasan ang dami',
    incQtyAria: 'Dagdagan ang dami',
    removeAria: 'Alisin',
    subtotalCol: 'Subtotal',
    subtotalProducts: 'Subtotal ng Produkto ({{count}} item)',
    subtotalProductsSimple: 'Subtotal ng Produkto',
    serviceFeeRow: 'Bayad sa Serbisyo ng App',
    serviceFeeDesc: 'Para sa bawat transaksyon sa Cash, Bank Transfer, at E-Wallet',
    totalAmountLabel: 'Kabuuang Halaga',
    sentToIncoming: 'Direktang ipapadala ang order sa Incoming Orders ng staff ng {{store}}',
    actionMenuAria: 'Menu ng Pagkilos sa Pamimili',
    addMoreBtn: 'Dagdagan Pa',
    submittingBtn: 'Ipinapadala...',
    submitBtn: 'Isumite ang Order',
    paySectionTitle: 'Pumili ng Paraan ng Pagbabayad',
    paySectionSubtitle: 'Direktang pinapamahalaan ng may-ari ng tindahan nang real-time.',
    payNoMethodTitle: 'Walang aktibong paraan ng pagbabayad',
    payNoMethodDesc: 'Hindi pa nagbubukas ng paraan ng pagbabayad ang may-ari. Magtanong sa kahera.',
    payTrialCashOnly: 'Cash lamang sa kahera ang available sa Trial Account mode.',
    payCashLabel: 'Cash (Magbayad sa Kahera)',
    payCashDesc: 'Ipapadala ang order sa kahera · magbayad ng cash pagkuha ng order.',
    payBankLabel: 'Bank Transfer',
    payBankDesc: 'Mag-transfer sa bank account ng tindahan at maghintay ng kumpirmasyon.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'I-scan ang QRIS o magpadala sa e-wallet ng tindahan.',
    payRequiredErr: 'Pumili muna ng magagamit na paraan ng pagbabayad.',
    cashConfirmedBadge: 'Naghihintay ng Cash Payment sa Kahera',
    cashConfirmedTitle: 'Matagumpay na Naipadala ang Cash Order!',
    cashConfirmedDesc: 'Mangyaring pumunta sa kahera ng tindahan upang magbayad ng cash.',
    onlineWaitingBadge: 'Naghihintay ng Online Payment',
    onlineWaitingTitle: 'Kumpletuhin ang Iyong Pagbabayad',
    onlineWaitingDesc:
      'Magbayad ayon sa detalye sa ibaba. Awtomatikong magiging BAYAD NA ito kapag naberipika.',
    onlinePaidBadge: 'BAYAD NA · Naberipika',
    onlinePaidTitle: 'Matagumpay ang Online Payment!',
    onlinePaidDesc: 'Salamat! Naberipika na ang bayad at inihahanda na ng tindahan ang iyong order.',
    onlineExpiredTitle: 'Nag-expire ang Oras ng Pagbabayad',
    onlineExpiredDesc:
      'Nag-expire o nabigo ang payment session na ito. Pumili ng ibang paraan ng pagbabayad.',
    copyBtn: 'Kopyahin',
    copiedBtn: 'Nakopya',
    checkStatusBtn: 'Suriin ang Status ng Bayad',
    checkingStatusBtn: 'Sinusuri...',
    continueDoneBtn: 'Tapos na & Magpatuloy',
    changePaymentBtn: 'Pumili ng Ibang Paraan',
    payRefLabel: 'Reference Code',
    payTargetBankLabel: 'Account na Padadalhan',
    payAccHolderLabel: 'Pangalan sa Account',
    payExpiresInLabel: 'Natitirang Oras',
    payInstructionsLabel: 'Mga Tagubilin sa Pagbabayad',
    paySubmitOnlineBtn: 'Magpatuloy sa Pagbabayad',
  },
  ko: {
    nameRequired: '고객 성함을 입력해 주세요.',
    waInvalid: '유효한 WhatsApp 번호(최소 8자리)를 입력해 주세요.',
    noBrand: '브랜드 없음',
    submitFail: '매장으로 주문을 전송하지 못했습니다. 다시 시도해 주세요.',
    backToCatalog: '카탈로그로 돌아가기',
    step1Title: '주문자 정보',
    step1Subtitle: '{{store}} · {{count}}개 상품 주문 대기',
    step1CardTitle: '주문 전 연락처 입력',
    step1CardDesc:
      '상품 준비가 완료되면 매장 직원이 안내드릴 수 있도록 성함과 WhatsApp 번호를 입력해 주세요.',
    nameLabel: '고객 성함',
    namePlaceholder: '예: 김지영',
    waLabel: 'WhatsApp 번호',
    waPlaceholder: '예: 081234567890',
    noteLabel: '매장 직원 요청사항 (선택)',
    notePlaceholder: '예: 선물 포장 / 앞 카운터 수령',
    continueBtn: '주문 내역 확인으로 이동',
    step2Title: '총 결제 내역',
    orderNoLabel: '주문 번호',
    orderDetailsHeader: '고객 주문 상세',
    itemsSelected: '{{count}}개 상품 선택됨',
    customerNameLabel: '주문자명',
    customerNoteLabel: '추가 메모',
    editDataBtn: '정보 수정',
    emptyCartTitle: '장바구니에 상품이 없습니다',
    emptyCartDesc: '아래 상품 추가 버튼을 눌러 카탈로그에서 상품을 선택해 주세요.',
    variantLabel: '옵션:',
    perUnit: '개',
    decQtyAria: '수량 감소',
    incQtyAria: '수량 증가',
    removeAria: '삭제',
    subtotalCol: '소계',
    subtotalProducts: '상품 소계 ({{count}}개)',
    subtotalProductsSimple: '상품 소계',
    serviceFeeRow: '앱 서비스 수수료',
    serviceFeeDesc: '현금, 계좌이체, 전자지갑 결제 시 건당 적용',
    totalAmountLabel: '총 결제 금액',
    sentToIncoming: '주문은 {{store}} 직원의 접수 대기 목록으로 즉시 전송됩니다',
    actionMenuAria: '주문 실행 메뉴',
    addMoreBtn: '상품 더 담기',
    submittingBtn: '전송 중...',
    submitBtn: '주문 접수하기',
    paySectionTitle: '결제 수단 선택',
    paySectionSubtitle: '활성 결제 수단은 점주가 실시간으로 설정합니다.',
    payNoMethodTitle: '활성화된 결제 수단 없음',
    payNoMethodDesc: '점주가 아직 결제 수단을 활성화하지 않았습니다. 매장 직원에게 문의하세요.',
    payTrialCashOnly: '체험 계정 모드에서는 카운터 현금 결제만 지원됩니다.',
    payCashLabel: '현금 (카운터 현장 결제)',
    payCashDesc: '카운터로 주문을 보내고 상품 수령 시 현금으로 결제합니다.',
    payBankLabel: '계좌이체',
    payBankDesc: '매장 계좌로 입금 후 확인을 기다립니다.',
    payQrisLabel: '전자지갑 / QRIS',
    payQrisDesc: 'QRIS를 스캔하거나 매장 전자지갑으로 송금하세요.',
    payRequiredErr: '먼저 이용 가능한 결제 수단을 선택해 주세요.',
    cashConfirmedBadge: '카운터 현금 결제 대기',
    cashConfirmedTitle: '현금 주문이 전송되었습니다!',
    cashConfirmedDesc: '매장 카운터에서 총 금액을 현금으로 결제해 주세요.',
    onlineWaitingBadge: '온라인 결제 대기 중',
    onlineWaitingTitle: '결제를 완료해 주세요',
    onlineWaitingDesc:
      '아래 안내에 따라 결제해 주세요. 확인이 완료되면 자동으로 결제 완료로 전환됩니다.',
    onlinePaidBadge: '결제 완료 · 확인됨',
    onlinePaidTitle: '온라인 결제 완료!',
    onlinePaidDesc: '감사합니다! 결제가 확인되어 매장에서 상품을 준비하고 있습니다.',
    onlineExpiredTitle: '결제 시간 만료',
    onlineExpiredDesc:
      '결제 세션이 만료되었거나 실패했습니다. 다른 결제 수단을 선택해 주세요.',
    copyBtn: '복사',
    copiedBtn: '복사됨',
    checkStatusBtn: '결제 상태 확인',
    checkingStatusBtn: '확인 중...',
    continueDoneBtn: '완료 및 계속',
    changePaymentBtn: '다른 결제 수단 선택',
    payRefLabel: '참조 코드',
    payTargetBankLabel: '입금 계좌',
    payAccHolderLabel: '예금주',
    payExpiresInLabel: '남은 시간',
    payInstructionsLabel: '결제 안내',
    paySubmitOnlineBtn: '결제 진행하기',
  },
  ja: {
    nameRequired: 'お客様のお名前は必須です。',
    waInvalid: '有効なWhatsApp番号（8桁以上）を入力してください。',
    noBrand: 'ブランドなし',
    submitFail: '店舗への注文送信に失敗しました。もう一度お試しください。',
    backToCatalog: 'カタログへ戻る',
    step1Title: 'お客様情報',
    step1Subtitle: '{{store}} · {{count}}点が注文準備完了',
    step1CardTitle: '注文前にお客様情報を入力',
    step1CardDesc:
      '商品の準備が整った際にお知らせできるよう、お名前とWhatsApp番号をご入力ください。',
    nameLabel: 'お名前',
    namePlaceholder: '例：田中 花子',
    waLabel: 'WhatsApp 番号',
    waPlaceholder: '例：081234567890',
    noteLabel: '店舗スタッフへのメモ（任意）',
    notePlaceholder: '例：ギフト包装 / 正面レジで受取',
    continueBtn: '注文内容の確認へ進む',
    step2Title: 'お買い物合計明細',
    orderNoLabel: '注文番号',
    orderDetailsHeader: 'ご注文明細',
    itemsSelected: '{{count}}点選択中',
    customerNameLabel: 'ご注文者名',
    customerNoteLabel: '追加メモ',
    editDataBtn: '情報を変更',
    emptyCartTitle: '買い物リストに商品がまだありません',
    emptyCartDesc: '下の「商品を追加」ボタンからカタログの商品をお選びください。',
    variantLabel: '種類:',
    perUnit: '点',
    decQtyAria: '数量を減らす',
    incQtyAria: '数量を増やす',
    removeAria: '削除',
    subtotalCol: '小計',
    subtotalProducts: '商品小計（{{count}}点）',
    subtotalProductsSimple: '商品小計',
    serviceFeeRow: 'アプリサービス料',
    serviceFeeDesc: '現金・銀行振込・電子マネーのお取引ごとに適用',
    totalAmountLabel: '合計金額',
    sentToIncoming: 'ご注文は {{store}} の受信注文リストへ直接送信されます',
    actionMenuAria: '購入操作メニュー',
    addMoreBtn: '商品を追加',
    submittingBtn: '送信中...',
    submitBtn: '注文を送信',
    paySectionTitle: 'お支払い方法を選択',
    paySectionSubtitle: '利用可能なお支払い方法は店舗オーナーによりリアルタイム管理されます。',
    payNoMethodTitle: '有効なお支払い方法がありません',
    payNoMethodDesc: '店舗オーナーがまだ決済方法を有効にしていません。レジにお問い合わせください。',
    payTrialCashOnly: 'トライアルアカウントではレジでの現金払いのみ利用可能です。',
    payCashLabel: '現金（レジでお支払い）',
    payCashDesc: 'レジへ注文を送信し、お受け取り時に現金でお支払いください。',
    payBankLabel: '銀行振込',
    payBankDesc: '店舗の指定口座へお振込み後、確認をお待ちください。',
    payQrisLabel: '電子マネー / QRIS',
    payQrisDesc: 'QRISをスキャンするか店舗の電子マネーへ送金してください。',
    payRequiredErr: '先にご利用可能なお支払い方法を選択してください。',
    cashConfirmedBadge: 'レジでの現金お支払い待ち',
    cashConfirmedTitle: '現金払いの注文を送信しました！',
    cashConfirmedDesc: '店舗のレジへお越しいただき、合計金額を現金でお支払いください。',
    onlineWaitingBadge: 'オンライン決済待ち',
    onlineWaitingTitle: 'お支払いを完了してください',
    onlineWaitingDesc:
      '下記の内容に沿ってお支払いください。確認が完了すると自動的に「支払い済み」に切り替わります。',
    onlinePaidBadge: '支払い済み · 確認完了',
    onlinePaidTitle: 'オンライン決済が完了しました！',
    onlinePaidDesc: 'ありがとうございます！お支払いが確認され、店舗が商品を準備しています。',
    onlineExpiredTitle: 'お支払いセッション期限切れ',
    onlineExpiredDesc:
      'この決済セッションは期限切れまたは失敗しました。別のお支払い方法をお選びください。',
    copyBtn: 'コピー',
    copiedBtn: 'コピー済み',
    checkStatusBtn: '支払い状況を確認',
    checkingStatusBtn: '確認中...',
    continueDoneBtn: '完了して続行',
    changePaymentBtn: '別の方法を選択',
    payRefLabel: '参照コード',
    payTargetBankLabel: '振込先口座',
    payAccHolderLabel: '口座名義',
    payExpiresInLabel: '残り時間',
    payInstructionsLabel: 'お支払い手順',
    paySubmitOnlineBtn: 'お支払いへ進む',
  },
  ar: {
    nameRequired: 'اسم العميل مطلوب.',
    waInvalid: 'يرجى إدخال رقم واتساب صالح (8 أرقام على الأقل).',
    noBrand: 'بدون علامة تجارية',
    submitFail: 'فشل إرسال الطلب إلى المتجر. يرجى المحاولة مرة أخرى.',
    backToCatalog: 'العودة إلى الكتالوج',
    step1Title: 'بيانات العميل',
    step1Subtitle: '{{store}} · {{count}} منتجات جاهزة للطلب',
    step1CardTitle: 'أدخل بياناتك قبل إرسال الطلب',
    step1CardDesc:
      'أدخل اسمك ورقم الواتساب ليتمكن موظفو المتجر من إعلامك فور جاهزية المنتجات.',
    nameLabel: 'اسم العميل',
    namePlaceholder: 'مثال: أم محمد',
    waLabel: 'رقم الواتساب',
    waPlaceholder: 'مثال: 081234567890',
    noteLabel: 'ملاحظة لموظفي المتجر (اختياري)',
    notePlaceholder: 'مثال: تغليف هدية / الاستلام من الصندوق الأمامي',
    continueBtn: 'المتابعة إلى ملخص الطلب',
    step2Title: 'ملخص إجمالي المشتريات',
    orderNoLabel: 'رقم الطلب',
    orderDetailsHeader: 'تفاصيل طلب العميل',
    itemsSelected: 'تم اختيار {{count}} منتجات',
    customerNameLabel: 'اسم العميل',
    customerNoteLabel: 'ملاحظة إضافية',
    editDataBtn: 'تعديل البيانات',
    emptyCartTitle: 'لا توجد منتجات في قائمة التسوق بعد',
    emptyCartDesc: 'اضغط على إضافة المزيد أدناه لاختيار منتجات من الكتالوج.',
    variantLabel: 'النوع:',
    perUnit: 'وحدة',
    decQtyAria: 'إنقاص الكمية',
    incQtyAria: 'زيادة الكمية',
    removeAria: 'حذف',
    subtotalCol: 'المجموع الفرعي',
    subtotalProducts: 'مجموع المنتجات ({{count}} قطع)',
    subtotalProductsSimple: 'مجموع المنتجات',
    serviceFeeRow: 'رسوم خدمة التطبيق',
    serviceFeeDesc: 'تُطبّق لكل معاملة للدفع النقدي والتحويل البنكي والمحفظة الإلكترونية',
    totalAmountLabel: 'الإجمالي الكلي',
    sentToIncoming: 'سيُرسل الطلب مباشرة إلى قائمة الطلبات الواردة لدى موظفي {{store}}',
    actionMenuAria: 'قائمة إجراءات التسوق',
    addMoreBtn: 'إضافة المزيد',
    submittingBtn: 'جارٍ الإرسال...',
    submitBtn: 'إرسال الطلب',
    paySectionTitle: 'اختر طريقة الدفع',
    paySectionSubtitle: 'تُدار الطرق المتاحة مباشرة من مالك المتجر لحظيًا.',
    payNoMethodTitle: 'لا توجد طرق دفع مفعّلة',
    payNoMethodDesc: 'لم يفعّل مالك المتجر أي طريقة دفع بعد. يرجى التواصل مع الصندوق.',
    payTrialCashOnly: 'وضع الحساب التجريبي يدعم الدفع نقدًا عند الصندوق فقط.',
    payCashLabel: 'نقدًا (الدفع عند الصندوق)',
    payCashDesc: 'يُرسل الطلب إلى الصندوق وتدفع نقدًا عند الاستلام.',
    payBankLabel: 'تحويل بنكي',
    payBankDesc: 'حوّل إلى الحساب البنكي للمتجر وانتظر التحقق.',
    payQrisLabel: 'محفظة إلكترونية / QRIS',
    payQrisDesc: 'امسح رمز QRIS أو حوّل إلى المحفظة الإلكترونية للمتجر.',
    payRequiredErr: 'يرجى اختيار طريقة دفع متاحة أولًا.',
    cashConfirmedBadge: 'بانتظار الدفع النقدي عند الصندوق',
    cashConfirmedTitle: 'تم إرسال الطلب النقدي بنجاح!',
    cashConfirmedDesc: 'يرجى التوجه إلى صندوق المتجر لدفع المبلغ الإجمالي نقدًا.',
    onlineWaitingBadge: 'بانتظار الدفع الإلكتروني',
    onlineWaitingTitle: 'أكمل عملية الدفع',
    onlineWaitingDesc:
      'ادفع وفق التفاصيل أدناه. ستتحدث هذه الشاشة تلقائيًا إلى مدفوع فور التحقق.',
    onlinePaidBadge: 'مدفوع · تم التحقق',
    onlinePaidTitle: 'تم الدفع الإلكتروني بنجاح!',
    onlinePaidDesc: 'شكرًا لك! تم التحقق من الدفع والمتجر يجهّز طلبك الآن.',
    onlineExpiredTitle: 'انتهت مهلة جلسة الدفع',
    onlineExpiredDesc: 'انتهت صلاحية جلسة الدفع هذه أو فشلت. يرجى اختيار طريقة أخرى.',
    copyBtn: 'نسخ',
    copiedBtn: 'تم النسخ',
    checkStatusBtn: 'التحقق من حالة الدفع',
    checkingStatusBtn: 'جارٍ التحقق...',
    continueDoneBtn: 'إنهاء ومتابعة',
    changePaymentBtn: 'اختر طريقة أخرى',
    payRefLabel: 'رمز المرجع',
    payTargetBankLabel: 'الحساب المستلم',
    payAccHolderLabel: 'صاحب الحساب',
    payExpiresInLabel: 'الوقت المتبقي',
    payInstructionsLabel: 'تعليمات الدفع',
    paySubmitOnlineBtn: 'المتابعة إلى الدفع',
  },
  pt: {
    nameRequired: 'Nome do cliente é obrigatório.',
    waInvalid: 'Informe um número de WhatsApp válido (mínimo 8 dígitos).',
    noBrand: 'Sem Marca',
    submitFail: 'Falha ao enviar pedido à loja. Tente novamente.',
    backToCatalog: 'Voltar ao Catálogo',
    step1Title: 'Dados do Cliente',
    step1Subtitle: '{{store}} · {{count}} produtos prontos',
    step1CardTitle: 'Preencha seus Dados Antes do Pedido',
    step1CardDesc:
      'Informe seu nome e WhatsApp para que a equipe da loja avise quando os itens estiverem prontos.',
    nameLabel: 'Nome do Cliente',
    namePlaceholder: 'Ex.: Maria Silva',
    waLabel: 'Número do WhatsApp',
    waPlaceholder: 'Ex.: 081234567890',
    noteLabel: 'Observação para a Loja (Opcional)',
    notePlaceholder: 'Ex.: Embalar para presente / retirar no caixa',
    continueBtn: 'Ir para Resumo da Compra',
    step2Title: 'Resumo Total da Compra',
    orderNoLabel: 'Pedido Nº',
    orderDetailsHeader: 'Detalhes do Pedido',
    itemsSelected: '{{count}} itens selecionados',
    customerNameLabel: 'Nome do Cliente',
    customerNoteLabel: 'Observação Adicional',
    editDataBtn: 'Alterar Dados',
    emptyCartTitle: 'Nenhum produto na lista ainda',
    emptyCartDesc: 'Toque em Adicionar Mais abaixo para escolher produtos no catálogo.',
    variantLabel: 'Variante:',
    perUnit: 'unid.',
    decQtyAria: 'Diminuir quantidade',
    incQtyAria: 'Aumentar quantidade',
    removeAria: 'Remover',
    subtotalCol: 'Subtotal',
    subtotalProducts: 'Subtotal dos Produtos ({{count}} itens)',
    subtotalProductsSimple: 'Subtotal dos Produtos',
    serviceFeeRow: 'Taxa de Serviço do Aplicativo',
    serviceFeeDesc: 'Aplicável por transação para Dinheiro, Banco e E-Wallet',
    totalAmountLabel: 'Total da Compra',
    sentToIncoming: 'O pedido irá direto para Pedidos Recebidos de {{store}}',
    actionMenuAria: 'Ações da Compra',
    addMoreBtn: 'Adicionar Mais',
    submittingBtn: 'Enviando...',
    submitBtn: 'Enviar Pedido',
    paySectionTitle: 'Escolha a Forma de Pagamento',
    paySectionSubtitle: 'Métodos ativos atualizados em tempo real pelo proprietário.',
    payNoMethodTitle: 'Nenhum método de pagamento ativo',
    payNoMethodDesc: 'O proprietário ainda não ativou métodos de pagamento. Consulte o caixa.',
    payTrialCashOnly: 'O modo Conta Trial suporta apenas pagamento em Dinheiro no caixa.',
    payCashLabel: 'Dinheiro (Pagar no Caixa)',
    payCashDesc: 'Envia o pedido ao caixa para pagamento em dinheiro na loja.',
    payBankLabel: 'Transferência Bancária',
    payBankDesc: 'Transfira para a conta da loja e aguarde a verificação.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'Leia o QRIS ou envie para a carteira digital da loja.',
    payRequiredErr: 'Selecione um método de pagamento disponível.',
    cashConfirmedBadge: 'Aguardando Pagamento no Caixa',
    cashConfirmedTitle: 'Pedido em Dinheiro Enviado!',
    cashConfirmedDesc: 'Dirija-se ao caixa da loja para efetuar o pagamento em dinheiro.',
    onlineWaitingBadge: 'Aguardando Pagamento Online',
    onlineWaitingTitle: 'Conclua seu Pagamento',
    onlineWaitingDesc:
      'Pague conforme os dados abaixo. Esta tela muda automaticamente para PAGO após verificação.',
    onlinePaidBadge: 'PAGO · Pagamento Verificado',
    onlinePaidTitle: 'Pagamento Online Confirmado!',
    onlinePaidDesc: 'Obrigado! Seu pagamento foi verificado e a loja já está preparando o pedido.',
    onlineExpiredTitle: 'Tempo de Pagamento Expirado',
    onlineExpiredDesc: 'Esta sessão de pagamento expirou ou falhou. Escolha outro método e tente novamente.',
    copyBtn: 'Copiar',
    copiedBtn: 'Copiado',
    checkStatusBtn: 'Verificar Status',
    checkingStatusBtn: 'Verificando...',
    continueDoneBtn: 'Concluir e Continuar',
    changePaymentBtn: 'Escolher Outro Método',
    payRefLabel: 'Código de Referência',
    payTargetBankLabel: 'Conta de Destino',
    payAccHolderLabel: 'Titular',
    payExpiresInLabel: 'Tempo Restante',
    payInstructionsLabel: 'Instruções de Pagamento',
    paySubmitOnlineBtn: 'Ir para Pagamento',
  },
  ms: {
    nameRequired: 'Nama pelanggan wajib diisi.',
    waInvalid: 'Masukkan nombor WhatsApp yang sah (minimum 8 angka).',
    noBrand: 'Tiada Jenama',
    submitFail: 'Gagal menghantar pesanan ke kedai. Sila cuba lagi.',
    backToCatalog: 'Kembali ke Katalog',
    step1Title: 'Maklumat Pelanggan',
    step1Subtitle: '{{store}} · {{count}} produk sedia dipesan',
    step1CardTitle: 'Isi Maklumat Pemesan Sebelum Pesanan',
    step1CardDesc:
      'Masukkan nama dan nombor WhatsApp anda supaya kakitangan kedai dapat memaklumkan apabila barang siap disediakan.',
    nameLabel: 'Nama Pelanggan',
    namePlaceholder: 'Contoh: Puan Rina',
    waLabel: 'Nombor WhatsApp',
    waPlaceholder: 'Contoh: 081234567890',
    noteLabel: 'Catatan untuk Kakitangan Kedai (Pilihan)',
    notePlaceholder: 'Contoh: Bungkus hadiah / ambil di kaunter hadapan',
    continueBtn: 'Teruskan ke Ringkasan Belian',
    step2Title: 'Ringkasan Jumlah Belian',
    orderNoLabel: 'No. Pesanan',
    orderDetailsHeader: 'Butiran Pesanan Pelanggan',
    itemsSelected: '{{count}} barang dipilih',
    customerNameLabel: 'Nama Pemesan',
    customerNoteLabel: 'Catatan Tambahan',
    editDataBtn: 'Ubah Maklumat',
    emptyCartTitle: 'Belum ada produk dalam senarai belian',
    emptyCartDesc: 'Sentuh butang Tambah Belian di bawah untuk memilih produk daripada katalog.',
    variantLabel: 'Varian:',
    perUnit: 'unit',
    decQtyAria: 'Kurangkan kuantiti',
    incQtyAria: 'Tambah kuantiti',
    removeAria: 'Padam',
    subtotalCol: 'Subjumlah',
    subtotalProducts: 'Subjumlah Produk ({{count}} barang)',
    subtotalProductsSimple: 'Subjumlah Produk',
    serviceFeeRow: 'Caj Perkhidmatan Aplikasi',
    serviceFeeDesc: 'Dikenakan setiap transaksi Tunai, Bank & E-Wallet',
    totalAmountLabel: 'Jumlah Keseluruhan',
    sentToIncoming: 'Pesanan akan terus dihantar ke senarai Pesanan Masuk kakitangan {{store}}',
    actionMenuAria: 'Menu Tindakan Belian',
    addMoreBtn: 'Tambah Belian',
    submittingBtn: 'Menghantar...',
    submitBtn: 'Hantar Pesanan',
    paySectionTitle: 'Pilih Kaedah Pembayaran',
    paySectionSubtitle: 'Kaedah aktif ditetapkan oleh pemilik kedai secara masa nyata.',
    payNoMethodTitle: 'Tiada kaedah pembayaran aktif',
    payNoMethodDesc: 'Pemilik kedai belum mengaktifkan sebarang kaedah pembayaran.',
    payTrialCashOnly: 'Mod Akaun Percubaan hanya menyokong bayaran Tunai di kaunter.',
    payCashLabel: 'Tunai (Bayar di Kaunter)',
    payCashDesc: 'Pesanan dihantar ke juruwang untuk bayaran tunai semasa ambil barang.',
    payBankLabel: 'Pindahan Bank',
    payBankDesc: 'Pindah ke akaun bank kedai dan tunggu pengesahan.',
    payQrisLabel: 'E-Wallet / QRIS',
    payQrisDesc: 'Imbas QRIS atau pindah ke e-wallet kedai.',
    payRequiredErr: 'Sila pilih kaedah pembayaran yang tersedia terlebih dahulu.',
    cashConfirmedBadge: 'Menunggu Bayaran Tunai di Kaunter',
    cashConfirmedTitle: 'Pesanan Tunai Berjaya Dihantar!',
    cashConfirmedDesc: 'Sila ke kaunter juruwang kedai untuk membuat bayaran tunai.',
    onlineWaitingBadge: 'Menunggu Pembayaran Dalam Talian',
    onlineWaitingTitle: 'Selesaikan Pembayaran Anda',
    onlineWaitingDesc:
      'Buat bayaran mengikut butiran di bawah. Halaman ini akan bertukar kepada LUNAS secara automatik.',
    onlinePaidBadge: 'LUNAS · Pembayaran Disahkan',
    onlinePaidTitle: 'Pembayaran Dalam Talian Berjaya!',
    onlinePaidDesc: 'Terima kasih! Pembayaran anda telah disahkan LUNAS dan kedai sedang menyediakan pesanan.',
    onlineExpiredTitle: 'Tempoh Pembayaran Tamat',
    onlineExpiredDesc: 'Sesi pembayaran ini telah tamat tempoh atau gagal. Sila pilih kaedah lain.',
    copyBtn: 'Salin',
    copiedBtn: 'Disalin',
    checkStatusBtn: 'Semak Status Bayaran',
    checkingStatusBtn: 'Menyemak...',
    continueDoneBtn: 'Selesai & Teruskan',
    changePaymentBtn: 'Pilih Kaedah Lain',
    payRefLabel: 'Kod Rujukan',
    payTargetBankLabel: 'Akaun Tujuan',
    payAccHolderLabel: 'Pemegang Akaun',
    payExpiresInLabel: 'Baki Masa',
    payInstructionsLabel: 'Arahan Pembayaran',
    paySubmitOnlineBtn: 'Teruskan ke Pembayaran',
  },
};

interface CheckoutReceiptViewProps {
  store: StorePublicInfo;
  sessionId?: string;
  cartItems: CartItem[];
  customerInfo: CustomerOrderInfo | null;
  onSaveCustomerInfo: (info: CustomerOrderInfo) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onAddMoreProducts: () => void;
  onOrderSubmitted?: (order: SalesOrderRecord) => void;
}

export const CheckoutReceiptView: React.FC<CheckoutReceiptViewProps> = ({
  store,
  sessionId = '',
  cartItems,
  customerInfo,
  onSaveCustomerInfo,
  onUpdateQuantity,
  onRemoveItem,
  onAddMoreProducts,
  onOrderSubmitted,
}) => {
  const { language, tr } = useI18n();
  const copy = CHECKOUT_COPY[language] || CHECKOUT_COPY.id;
  const [nameInput, setNameInput] = useState(customerInfo?.customerName || '');
  const [whatsappInput, setWhatsappInput] = useState(customerInfo?.whatsappNumber || '');
  const [noteInput, setNoteInput] = useState(customerInfo?.note || '');
  const [biodataError, setBiodataError] = useState('');
  const [editingBiodata, setEditingBiodata] = useState(!customerInfo);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [orderNonce, setOrderNonce] = useState(0);
  const [previewOrderNumber, setPreviewOrderNumber] = useState<string>(() =>
    formatStoreDisplayOrderNumber(store.name, 1)
  );

  useEffect(() => {
    let active = true;
    setPreviewOrderNumber(formatStoreDisplayOrderNumber(store.name, 1));
    void dataRepository
      .peekNextOrderNumber(store.id, store.name)
      .then((preview) => {
        if (active && preview?.displayOrderNumber) {
          setPreviewOrderNumber(preview.displayOrderNumber);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [store.id, store.name, orderNonce]);

  const [paymentSettings, setPaymentSettings] = useState<StorePaymentSettings>(() =>
    defaultStorePaymentSettingsClient(store.id)
  );
  const [serviceFeeConfig, setServiceFeeConfig] = useState<ServiceFeeConfig>(() =>
    normalizeServiceFeeConfig()
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodId>('cash');
  const [cashSubmittedOrder, setCashSubmittedOrder] = useState<SalesOrderRecord | null>(null);
  const [onlineWaitingOrder, setOnlineWaitingOrder] = useState<SalesOrderRecord | null>(null);
  const [qrisQrDataUrl, setQrisQrDataUrl] = useState('');
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [checkingOnlineStatus, setCheckingOnlineStatus] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const completedCallbackSentRef = useRef<string | null>(null);
  const notifiedSprinterOrdersRef = useRef<Set<string>>(new Set());
  const [step2Tab, setStep2Tab] = useState<'items' | 'payment'>('items');

  useEffect(() => {
    let active = true;
    void dataRepository.getServiceFeeConfig().then((cfg) => {
      if (active) setServiceFeeConfig(cfg);
    });
    const unsubFee = dataRepository.subscribeServiceFeeConfig((cfg) => {
      if (active) setServiceFeeConfig(cfg);
    });
    return () => {
      active = false;
      unsubFee?.();
    };
  }, []);

  const activeMethods = useMemo<PaymentMethodId[]>(() => {
    const list: PaymentMethodId[] = [];
    if (paymentSettings.cashEnabled) list.push('cash');
    if (paymentSettings.bankTransferEnabled) list.push('bank_transfer');
    if (paymentSettings.ewalletQrisEnabled) list.push('ewallet_qris');
    return list;
  }, [paymentSettings]);

  useEffect(() => {
    if (activeMethods.length > 0 && !activeMethods.includes(selectedPaymentMethod)) {
      setSelectedPaymentMethod(activeMethods[0]);
    }
  }, [activeMethods, selectedPaymentMethod]);

  useEffect(() => {
    let active = true;

    void dataRepository.getStorePaymentSettings(store.id).then((cfg) => {
      if (active) setPaymentSettings(cfg);
    });

    const unsubSse = subscribeToStoreEvents(store.id, (ev) => {
      if (ev.topic === 'payment_settings') {
        void dataRepository.getStorePaymentSettings(store.id).then((cfg) => {
          if (active) setPaymentSettings(cfg);
        });
      }
    });

    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (detail?.storeId === store.id && detail.topic === 'payment_settings') {
        void dataRepository.getStorePaymentSettings(store.id).then((cfg) => {
          if (active) setPaymentSettings(cfg);
        });
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    let unsubFs = () => {};
    if (isFirebaseConfigured) {
      unsubFs = subscribeStorePaymentSettingsInFirestore(store.id, (remote) => {
        if (active) setPaymentSettings(remote);
      });
    }

    return () => {
      active = false;
      unsubSse();
      unsubFs();
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
    };
  }, [store]);

  useEffect(() => {
    if (customerInfo) {
      setNameInput(customerInfo.customerName);
      setWhatsappInput(customerInfo.whatsappNumber);
      setNoteInput(customerInfo.note || '');
      setEditingBiodata(false);
    } else {
      setEditingBiodata(true);
    }
  }, [customerInfo]);

  const totalItems = cartItems.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const itemsSubtotal = cartItems.reduce(
    (sum, item) =>
      sum + Math.max(0, Number(item.product?.storePrice) || 0) * Math.max(0, Number(item.quantity) || 0),
    0
  );
  const serviceFee = cartItems.length > 0 ? serviceFeeConfig.totalFee : 0;
  const totalAmount = itemsSubtotal + serviceFee;

  const handleBiodataSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanWa = whatsappInput.replace(/[^\d+]/g, '').trim();
    const cleanNote = noteInput.trim().slice(0, 300);

    if (cleanName.length < 2) {
      setBiodataError(copy.nameRequired);
      return;
    }
    if (cleanWa.length < 8) {
      setBiodataError(copy.waInvalid);
      return;
    }

    setBiodataError('');
    onSaveCustomerInfo({
      customerName: cleanName,
      whatsappNumber: cleanWa,
      note: cleanNote,
    });
    setEditingBiodata(false);
  };

  const refreshOnlineOrderStatus = useCallback(async () => {
    if (!onlineWaitingOrder) return;
    setCheckingOnlineStatus(true);
    try {
      const statusRes = await dataRepository.fetchOrderPaymentStatus(
        store.id,
        onlineWaitingOrder.receiptNumber
      );
      if (statusRes?.paymentStatus && statusRes.paymentStatus !== onlineWaitingOrder.paymentStatus) {
        setOnlineWaitingOrder((prev) =>
          prev
            ? {
                ...prev,
                paymentStatus: statusRes.paymentStatus as SalesOrderRecord['paymentStatus'],
                paymentVerifiedSource:
                  statusRes.paymentVerifiedSource || prev.paymentVerifiedSource,
                paidAt: statusRes.paidAt || prev.paidAt || null,
              }
            : prev
        );
      }
    } finally {
      setCheckingOnlineStatus(false);
    }
  }, [onlineWaitingOrder, store.id]);

  // Listen to real-time Firestore & SSE status updates for the pending online order
  useEffect(() => {
    if (!onlineWaitingOrder || onlineWaitingOrder.paymentStatus === 'paid') return;
    const receiptNo = onlineWaitingOrder.receiptNumber;

    let unsubFs = () => {};
    if (isFirebaseConfigured) {
      unsubFs = subscribeSingleOrderInFirestore(store.id, receiptNo, (remoteOrder) => {
        if (!remoteOrder) return;
        setOnlineWaitingOrder((prev) => {
          if (!prev || prev.receiptNumber !== receiptNo) return prev;
          return {
            ...prev,
            ...remoteOrder,
            paymentStatus:
              prev.paymentStatus === 'paid' ? 'paid' : remoteOrder.paymentStatus || prev.paymentStatus,
          };
        });
      });
    }

    const unsubSse = subscribeToStoreEvents(store.id, (ev) => {
      if (ev.topic === 'orders') {
        void refreshOnlineOrderStatus();
      }
    });

    const pollTimer = window.setInterval(() => {
      void refreshOnlineOrderStatus();
    }, 4000);

    return () => {
      unsubFs();
      unsubSse();
      window.clearInterval(pollTimer);
    };
  }, [onlineWaitingOrder, refreshOnlineOrderStatus, store]);

  // Countdown until online payment expiry
  useEffect(() => {
    if (!onlineWaitingOrder || onlineWaitingOrder.paymentStatus !== 'pending_online') {
      setRemainingSec(0);
      return;
    }
    const targetMs = onlineWaitingOrder.paymentExpiresAt
      ? Date.parse(onlineWaitingOrder.paymentExpiresAt)
      : Date.now() + 15 * 60 * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      setRemainingSec(left);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [onlineWaitingOrder]);

  // Render QRIS QR code image cleanly when ewallet_qris is waiting
  useEffect(() => {
    let active = true;
    if (
      !onlineWaitingOrder ||
      onlineWaitingOrder.paymentMethod !== 'ewallet_qris' ||
      paymentSettings.qrisImageUrl
    ) {
      setQrisQrDataUrl('');
      return;
    }
    const qrText =
      onlineWaitingOrder.qrisPayload ||
      paymentSettings.qrisPayload ||
      (paymentSettings.ewalletAccountNumber
        ? `${paymentSettings.ewalletProvider || 'EWALLET'}:${paymentSettings.ewalletAccountNumber}:${onlineWaitingOrder.receiptNumber}:${onlineWaitingOrder.totalAmount}`
        : '');
    if (!qrText) {
      setQrisQrDataUrl('');
      return;
    }
    void QRCode.toDataURL(qrText, { width: 260, margin: 2 })
      .then((url) => {
        if (active) setQrisQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrisQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [onlineWaitingOrder, paymentSettings]);

  // Auto-continue to post-order flow once Cash is confirmed or Online becomes PAID
  useEffect(() => {
    if (cashSubmittedOrder) {
      if (completedCallbackSentRef.current === cashSubmittedOrder.receiptNumber) return;
      const t = window.setTimeout(() => {
        if (completedCallbackSentRef.current !== cashSubmittedOrder.receiptNumber) {
          completedCallbackSentRef.current = cashSubmittedOrder.receiptNumber;
          onOrderSubmitted?.(cashSubmittedOrder);
        }
      }, 2800);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [cashSubmittedOrder, onOrderSubmitted]);

  useEffect(() => {
    if (onlineWaitingOrder && onlineWaitingOrder.paymentStatus === 'paid') {
      if (!notifiedSprinterOrdersRef.current.has(onlineWaitingOrder.receiptNumber)) {
        notifiedSprinterOrdersRef.current.add(onlineWaitingOrder.receiptNumber);
        void triggerSprinterOrderNotification({
          orderId: onlineWaitingOrder.receiptNumber,
          displayOrderNumber: getOrderDisplayNumber(onlineWaitingOrder, store.name),
          storeId: store.id,
          customerName: onlineWaitingOrder.customerName || 'Konsumen',
          itemCount: Array.isArray(onlineWaitingOrder.items)
            ? onlineWaitingOrder.items.length
            : 1,
        });
      }
      if (completedCallbackSentRef.current === onlineWaitingOrder.receiptNumber) return;
      const t = window.setTimeout(() => {
        if (completedCallbackSentRef.current !== onlineWaitingOrder.receiptNumber) {
          completedCallbackSentRef.current = onlineWaitingOrder.receiptNumber;
          onOrderSubmitted?.(onlineWaitingOrder);
        }
      }, 2800);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [onlineWaitingOrder, onOrderSubmitted, store.id, store.name]);

  const handleCopyValue = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard API failure
    }
  };

  const handleSubmitOrder = async () => {
    if (cartItems.length === 0 || !customerInfo || submitting) return;
    if (activeMethods.length === 0 || !activeMethods.includes(selectedPaymentMethod)) {
      setSubmitError(copy.payRequiredErr);
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      // Validasi stok terbaru toko sebelum membuat pesanan agar tidak melebihi stok tersedia
      const latestProducts = await dataRepository
        .listProducts(store.id, { includeInactive: true, preferServer: true })
        .catch(() => []);
      if (latestProducts.length > 0) {
        const liveById = new Map(latestProducts.map((p) => [p.id, p]));
        const requestedById = new Map<number, { qty: number; fallbackName: string }>();
        for (const item of cartItems) {
          const prev = requestedById.get(item.product.id);
          requestedById.set(item.product.id, {
            qty: (prev?.qty || 0) + Math.max(0, Math.round(Number(item.quantity) || 0)),
            fallbackName: item.product.name,
          });
        }
        for (const [productId, req] of requestedById.entries()) {
          const liveProd = liveById.get(productId);
          if (!liveProd) continue;
          const liveStock = Math.max(0, Math.round(Number(liveProd.stockQty) || 0));
          if (liveProd.isActive === false || liveStock <= 0) {
            setSubmitError(
              tr(
                `Stok "${liveProd.name || req.fallbackName}" saat ini habis. Hapus produk ini dari keranjang untuk melanjutkan.`
              )
            );
            return;
          }
          if (req.qty > liveStock) {
            setSubmitError(
              tr(
                `Stok "${liveProd.name || req.fallbackName}" tersisa ${liveStock}. Kurangi jumlah pesanan terlebih dahulu.`
              )
            );
            return;
          }
        }
      }

      const nowIso = new Date().toISOString();
      const allocated = await dataRepository.allocateNextOrderNumber(store.id, store.name);
      const baseOrderPayload = {
        storeId: store.id,
        store_id: store.id,
        receiptNumber: allocated.receiptNumber,
        displayOrderNumber: allocated.displayOrderNumber,
        orderSequence: allocated.orderSequence,
        orderDateKey: allocated.orderDateKey,
        sessionId,
        customerName: customerInfo.customerName,
        whatsappNumber: customerInfo.whatsappNumber,
        note: (customerInfo.note || noteInput || '').trim().slice(0, 300),
        subtotalAmount: itemsSubtotal,
        serviceFee,
        developerFeeShare: cartItems.length > 0 ? serviceFeeConfig.developerShare : 0,
        storeFeeShare: cartItems.length > 0 ? serviceFeeConfig.storeShare : 0,
        priorityFee: serviceFee,
        totalAmount,
        isPriorityOrder: false,
        createdAt: nowIso,
        items: cartItems.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          brand: (item.product.brand || '').trim() || copy.noBrand,
          variant: (item.product.variant || '').trim(),
          categorySlug: item.product.categorySlug,
          quantity: item.quantity,
          unitPrice: item.product.storePrice,
          lineTotal: item.product.storePrice * item.quantity,
        })),
      };

      if (selectedPaymentMethod === 'cash') {
        const { order } = await dataRepository.submitConsumerOrder({
          ...baseOrderPayload,
          paymentMethod: 'cash',
          paymentStatus: 'waiting_cash',
          paymentChannel: 'Cash di Kasir',
          paymentTargetSummary: copy.payCashLabel,
          paymentUpdatedAt: nowIso,
        });
        saveTrackedConsumerReceipt({
          storeId: store.id,
          storeName: store.name,
          receiptNumber: order.receiptNumber,
          whatsappNumber: order.whatsappNumber,
          createdAt: order.createdAt,
        });
        dispatchLocalStoreSync('orders', store.id, order.receiptNumber);
        if (!notifiedSprinterOrdersRef.current.has(order.receiptNumber)) {
          notifiedSprinterOrdersRef.current.add(order.receiptNumber);
          void triggerSprinterOrderNotification({
            orderId: order.receiptNumber,
            displayOrderNumber: getOrderDisplayNumber(order, store.name),
            storeId: store.id,
            customerName: order.customerName || 'Konsumen',
            itemCount: Array.isArray(order.items) ? order.items.length : 1,
          });
        }
        setCashSubmittedOrder(order);
        return;
      }

      const intent = await dataRepository.createOnlinePaymentIntent({
        storeId: store.id,
        receiptNumber: allocated.receiptNumber,
        paymentMethod: selectedPaymentMethod,
        totalAmount,
      });

      const { order } = await dataRepository.submitConsumerOrder({
        ...baseOrderPayload,
        paymentMethod: selectedPaymentMethod,
        paymentStatus: 'pending_online',
        paymentChannel: intent.paymentChannel,
        paymentReference: intent.paymentReference,
        paymentTargetSummary: intent.paymentTargetSummary,
        qrisPayload: intent.qrisPayload,
        paymentCommitHash: intent.paymentCommitHash,
        paymentExpiresAt: intent.paymentExpiresAt,
        paymentUpdatedAt: nowIso,
      });

      saveTrackedConsumerReceipt({
        storeId: store.id,
        storeName: store.name,
        receiptNumber: order.receiptNumber,
        whatsappNumber: order.whatsappNumber,
        createdAt: order.createdAt,
      });
      dispatchLocalStoreSync('orders', store.id, order.receiptNumber);
      setOnlineWaitingOrder(order);
    } catch (err: unknown) {
      setSubmitError(tr(toFriendlyErrorMessage(err, copy.submitFail)));
    } finally {
      setSubmitting(false);
    }
  };

  // POST-SUBMIT CASH CONFIRMATION (Waiting for Cash Payment at Cashier — NOT LUNAS)
  if (cashSubmittedOrder) {
    return (
      <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-3.5 sm:px-6 pt-8 sm:pt-14 pb-12">
        <section className="animate-pastel-pop rounded-3xl bg-white/95 border border-amber-200 p-6 sm:p-10 shadow-[0_20px_50px_rgba(148,163,184,0.2)] text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border border-amber-300 flex items-center justify-center mx-auto">
            <Banknote className="w-8 h-8 text-[#92400E]" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-xs font-extrabold">
            <Clock className="w-3.5 h-3.5" />
            {copy.cashConfirmedBadge}
          </span>
          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              {copy.cashConfirmedTitle}
            </h1>
            <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.cashConfirmedDesc}</p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-4 text-left space-y-2 text-sm max-w-md mx-auto">
            <div className="flex items-center justify-between">
              <span className="text-[#475569]">{copy.orderNoLabel}</span>
              <span className="font-mono font-bold text-[#0369A1]">
                {getOrderDisplayNumber(cashSubmittedOrder, store.name)}
              </span>
            </div>
            {(cashSubmittedOrder.serviceFee ?? cashSubmittedOrder.priorityFee ?? 0) > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">{copy.subtotalProductsSimple}</span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {formatRupiah(cashSubmittedOrder.subtotalAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">{copy.serviceFeeRow}</span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {formatRupiah(
                      Number(cashSubmittedOrder.serviceFee ?? cashSubmittedOrder.priorityFee ?? 0)
                    )}
                  </span>
                </div>
              </>
            )}
            <div className="pt-2 border-t border-sky-200 flex items-center justify-between">
              <span className="font-bold text-[#1E293B]">{copy.totalAmountLabel}</span>
              <span className="font-mono text-lg font-extrabold text-[#1E293B] tabular-nums">
                {formatRupiah(cashSubmittedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="text-left space-y-3">
            <NotificationPermissionBanner
              role="consumer"
              storeId={store.id}
              phone={cashSubmittedOrder.whatsappNumber}
              trackedReceipts={[cashSubmittedOrder.receiptNumber]}
              compact
            />
            <ConsumerOrderTrackerSection
              storeId={store.id}
              storeName={store.name}
              sessionId={sessionId}
              whatsappNumber={cashSubmittedOrder.whatsappNumber}
              focusReceiptNumber={cashSubmittedOrder.receiptNumber}
              compact={true}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (completedCallbackSentRef.current !== cashSubmittedOrder.receiptNumber) {
                completedCallbackSentRef.current = cashSubmittedOrder.receiptNumber;
                onOrderSubmitted?.(cashSubmittedOrder);
              }
            }}
            className="min-h-[48px] px-7 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm btn-pastel-spring"
          >
            <CheckCircle2 className="w-4 h-4" />
            {copy.continueDoneBtn}
          </button>
        </section>
      </main>
    );
  }

  // POST-SUBMIT ONLINE WAITING FOR PAYMENT / VERIFIED PAID / EXPIRED SCREEN
  if (onlineWaitingOrder) {
    const isPaid = onlineWaitingOrder.paymentStatus === 'paid';
    const isExpiredOrFailed =
      onlineWaitingOrder.paymentStatus === 'expired' ||
      onlineWaitingOrder.paymentStatus === 'failed';
    const countdownMins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const countdownSecs = String(remainingSec % 60).padStart(2, '0');

    return (
      <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-3.5 sm:px-6 pt-6 sm:pt-12 pb-12">
        <section className="animate-pastel-pop rounded-3xl bg-white/95 border border-sky-200 overflow-hidden shadow-[0_22px_54px_rgba(148,163,184,0.22)]">
          <div
            className={`px-6 py-5 border-b flex flex-wrap items-center justify-between gap-3 ${
              isPaid
                ? 'bg-gradient-to-r from-[#ECFDF5] to-[#D1FAE5] border-emerald-200'
                : isExpiredOrFailed
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-sky-200'
            }`}
          >
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold border ${
                isPaid
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : isExpiredOrFailed
                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
              }`}
            >
              {isPaid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isExpiredOrFailed ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              {isPaid
                ? copy.onlinePaidBadge
                : isExpiredOrFailed
                  ? copy.onlineExpiredTitle
                  : copy.onlineWaitingBadge}
            </span>

            {!isPaid && !isExpiredOrFailed && remainingSec > 0 && (
              <span className="font-mono text-xs sm:text-sm font-extrabold text-[#0369A1] bg-white/90 px-3 py-1 rounded-full border border-sky-200 tabular-nums">
                {copy.payExpiresInLabel}: {countdownMins}:{countdownSecs}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {isPaid ? (
              <div className="text-center space-y-4 py-2">
                <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-emerald-700" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-emerald-950">
                    {copy.onlinePaidTitle}
                  </h1>
                  <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.onlinePaidDesc}</p>
                </div>

                <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-4 text-left space-y-2 text-sm max-w-md mx-auto">
                  <div className="flex items-center justify-between">
                    <span className="text-[#475569]">{copy.orderNoLabel}</span>
                    <span className="font-mono font-bold text-[#0369A1]">
                      {getOrderDisplayNumber(onlineWaitingOrder, store.name)}
                    </span>
                  </div>
                  {onlineWaitingOrder.paymentReference && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#475569]">{copy.payRefLabel}</span>
                      <span className="font-mono text-xs font-bold text-[#1E293B]">
                        {onlineWaitingOrder.paymentReference}
                      </span>
                    </div>
                  )}
                  {(onlineWaitingOrder.serviceFee ?? onlineWaitingOrder.priorityFee ?? 0) > 0 && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">{copy.subtotalProductsSimple}</span>
                        <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                          {formatRupiah(onlineWaitingOrder.subtotalAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">{copy.serviceFeeRow}</span>
                        <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                          {formatRupiah(
                            Number(
                              onlineWaitingOrder.serviceFee ?? onlineWaitingOrder.priorityFee ?? 0
                            )
                          )}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="pt-2 border-t border-emerald-200 flex items-center justify-between">
                    <span className="font-bold text-emerald-950">{copy.totalAmountLabel}</span>
                    <span className="font-mono text-lg font-extrabold text-emerald-800 tabular-nums">
                      {formatRupiah(onlineWaitingOrder.totalAmount)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (completedCallbackSentRef.current !== onlineWaitingOrder.receiptNumber) {
                      completedCallbackSentRef.current = onlineWaitingOrder.receiptNumber;
                      onOrderSubmitted?.(onlineWaitingOrder);
                    }
                  }}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-gradient-to-r from-[#A7F3D0] to-[#7DD3FC] border border-emerald-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm btn-pastel-spring"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {copy.continueDoneBtn}
                </button>
              </div>
            ) : isExpiredOrFailed ? (
              <div className="text-center space-y-4 py-3">
                <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
                <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
                  {copy.onlineExpiredTitle}
                </h1>
                <p className="text-sm text-[#475569] max-w-md mx-auto">{copy.onlineExpiredDesc}</p>
                <button
                  type="button"
                  onClick={() => {
                    setOnlineWaitingOrder(null);
                    setOrderNonce((n) => n + 1);
                  }}
                  className="min-h-[46px] px-6 py-2.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-300 text-[#0369A1] font-bold text-sm cursor-pointer btn-pastel-spring"
                >
                  {copy.changePaymentBtn}
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
                    {copy.onlineWaitingTitle}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#475569]">{copy.onlineWaitingDesc}</p>
                </div>

                <NotificationPermissionBanner
                  role="consumer"
                  storeId={store.id}
                  phone={onlineWaitingOrder.whatsappNumber}
                  trackedReceipts={[onlineWaitingOrder.receiptNumber]}
                  compact
                />

                {/* Amount & Ref Summary */}
                <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#475569]">{copy.orderNoLabel}</span>
                    <span className="font-mono text-sm font-extrabold text-[#0369A1]">
                      {getOrderDisplayNumber(onlineWaitingOrder, store.name)}
                    </span>
                  </div>
                  {onlineWaitingOrder.paymentReference && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#475569]">{copy.payRefLabel}</span>
                      <span className="font-mono text-xs font-bold text-[#1E293B]">
                        {onlineWaitingOrder.paymentReference}
                      </span>
                    </div>
                  )}
                  {(onlineWaitingOrder.serviceFee ?? onlineWaitingOrder.priorityFee ?? 0) > 0 && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#475569]">{copy.subtotalProductsSimple}</span>
                        <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                          {formatRupiah(onlineWaitingOrder.subtotalAmount)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#475569]">{copy.serviceFeeRow}</span>
                        <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                          {formatRupiah(
                            Number(
                              onlineWaitingOrder.serviceFee ?? onlineWaitingOrder.priorityFee ?? 0
                            )
                          )}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="pt-2 border-t border-sky-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1E293B]">{copy.totalAmountLabel}</span>
                    <span className="font-mono text-2xl font-extrabold text-[#0369A1] tabular-nums">
                      {formatRupiah(onlineWaitingOrder.totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Bank Transfer Destination Details */}
                {onlineWaitingOrder.paymentMethod === 'bank_transfer' && (
                  <div className="rounded-2xl bg-white border border-sky-200 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                      <Building2 className="w-4 h-4 text-[#0284C7]" />
                      <span>{copy.payTargetBankLabel}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-[#475569]">{copy.payBankLabel}</p>
                        <p className="font-extrabold text-[#1E293B]">{paymentSettings.bankName}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#475569]">{copy.payAccHolderLabel}</p>
                        <p className="font-bold text-[#1E293B]">{paymentSettings.bankAccountHolder}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-sky-200 px-4 py-3">
                      <span className="font-mono text-lg sm:text-xl font-extrabold text-[#0369A1] tracking-wide">
                        {paymentSettings.bankAccountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyValue('bankAcc', paymentSettings.bankAccountNumber)
                        }
                        className="min-h-[36px] px-3.5 py-1 rounded-full bg-white border border-sky-200 hover:bg-sky-50 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedField === 'bankAcc' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            {copy.copiedBtn}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {copy.copyBtn}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* E-Wallet / QRIS Destination Details */}
                {onlineWaitingOrder.paymentMethod === 'ewallet_qris' && (
                  <div className="rounded-2xl bg-white border border-sky-200 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
                        <QrCode className="w-4 h-4 text-[#0284C7]" />
                        <span>
                          {paymentSettings.qrisMerchantName ||
                            paymentSettings.ewalletProvider ||
                            copy.payQrisLabel}
                        </span>
                      </div>
                      {paymentSettings.ewalletProvider && (
                        <span className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] px-2.5 py-0.5 rounded-full">
                          {paymentSettings.ewalletProvider}
                        </span>
                      )}
                    </div>

                    {(paymentSettings.qrisImageUrl || qrisQrDataUrl) && (
                      <div className="flex flex-col items-center gap-2 py-2">
                        <div className="p-3 bg-white rounded-2xl border border-sky-200 shadow-xs">
                          <img
                            src={paymentSettings.qrisImageUrl || qrisQrDataUrl}
                            alt="QRIS Toko"
                            className="w-52 h-52 sm:w-60 sm:h-60 object-contain"
                          />
                        </div>
                      </div>
                    )}

                    {paymentSettings.ewalletAccountNumber && (
                      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-sky-200 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-xs text-[#475569]">
                            {paymentSettings.ewalletProvider || 'E-Wallet'} ·{' '}
                            {paymentSettings.ewalletAccountName || store.name}
                          </p>
                          <p className="font-mono text-base sm:text-lg font-extrabold text-[#0369A1] break-all">
                            {paymentSettings.ewalletAccountNumber}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyValue('ewalletAcc', paymentSettings.ewalletAccountNumber)
                          }
                          className="min-h-[36px] px-3.5 py-1 rounded-full bg-white border border-sky-200 hover:bg-sky-50 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          {copiedField === 'ewalletAcc' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              {copy.copiedBtn}
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              {copy.copyBtn}
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {paymentSettings.paymentInstructions && (
                  <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3.5 text-xs sm:text-sm text-[#78350F]">
                    <p className="font-bold">{copy.payInstructionsLabel}:</p>
                    <p className="mt-0.5">{paymentSettings.paymentInstructions}</p>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={checkingOnlineStatus}
                    onClick={() => void refreshOnlineOrderStatus()}
                    className="min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 btn-pastel-spring"
                  >
                    {checkingOnlineStatus ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    {checkingOnlineStatus ? copy.checkingStatusBtn : copy.checkStatusBtn}
                  </button>

                  <button
                    type="button"
                    onClick={onAddMoreProducts}
                    className="min-h-[46px] px-5 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#475569] font-bold text-xs sm:text-sm cursor-pointer btn-pastel-spring"
                  >
                    {copy.backToCatalog}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    );
  }

  // STEP 1: Consumer Biodata Form (Nama Konsumen + Nomor WhatsApp + Catatan Opsional)
  if (editingBiodata || !customerInfo) {
    return (
      <main className="max-w-2xl 2xl:max-w-3xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-10 pb-12 space-y-6">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 animate-pastel-enter">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[46px] sm:min-h-[48px] px-4 py-2.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(148,163,184,0.16)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            {copy.backToCatalog}
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl 2xl:text-3xl font-extrabold text-[#1E293B]">
              {copy.step1Title}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {copy.step1Subtitle
                .replace('{{store}}', store.name)
                .replace('{{count}}', String(totalItems))}
            </p>
          </div>
        </div>

        <section className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_48px_rgba(148,163,184,0.18)] animate-pastel-enter stagger-1">
          <div className="mb-6">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {copy.step1CardTitle}
            </h2>
            <p className="text-sm text-[#475569] mt-1">{copy.step1CardDesc}</p>
          </div>

          <form onSubmit={handleBiodataSubmit} className="space-y-4">
            {biodataError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {biodataError}
              </div>
            )}

            <div>
              <label
                htmlFor="biodata-nama"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                {copy.nameLabel}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-nama"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] text-sm sm:text-base bg-[#F8FAFC]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-whatsapp"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                {copy.waLabel}
              </label>
              <div className="relative">
                <MessageCircle className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder={copy.waPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] font-mono text-sm sm:text-base bg-[#F8FAFC]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-catatan"
                className="block text-xs sm:text-sm font-bold text-[#1E293B] mb-1.5"
              >
                {copy.noteLabel}
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-[#0284C7] absolute left-4 top-3.5 pointer-events-none" />
                <textarea
                  id="biodata-catatan"
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={copy.notePlaceholder}
                  maxLength={300}
                  className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] text-sm bg-[#F8FAFC]"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[54px] px-6 py-3.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#1E293B] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_24px_rgba(56,189,248,0.22)] btn-pastel-spring"
              >
                <ShoppingBag className="w-5 h-5 shrink-0" />
                <span>{copy.continueBtn}</span>
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  // STEP 2: Rincian Total Belanja -> Submit Order to Store (Clean 2-Tab Viewport-Fit Layout)
  return (
    <main className="max-w-4xl 2xl:max-w-[1200px] mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-16 space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between gap-2 animate-pastel-enter">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[38px] px-3 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{copy.backToCatalog}</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-xl font-extrabold text-[#1E293B] truncate">
              {copy.step2Title}
            </h1>
            <p className="text-[11px] sm:text-xs text-[#475569] truncate">
              {copy.orderNoLabel} <span className="font-mono font-semibold text-[#1E293B]">{previewOrderNumber}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditingBiodata(true)}
          className="min-h-[36px] px-3 py-1 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{copy.editDataBtn}</span>
        </button>
      </div>

      {/* 2-Tab Switcher for Step 2: 1. Daftar Barang | 2. Pembayaran & Kirim */}
      {cartItems.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 bg-white/95 p-1 rounded-2xl border border-sky-200 shadow-xs">
          <button
            type="button"
            onClick={() => setStep2Tab('items')}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              step2Tab === 'items'
                ? 'bg-[#0284C7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            1. Daftar Barang ({totalItems})
          </button>
          <button
            type="button"
            onClick={() => setStep2Tab('payment')}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              step2Tab === 'payment'
                ? 'bg-[#0284C7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            2. Pembayaran &amp; Kirim
          </button>
        </div>
      )}

      {submitError && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
          {submitError}
        </div>
      )}

      {/* TAB 1: DAFTAR BARANG & BIODATA RINGKAS */}
      {(step2Tab === 'items' || cartItems.length === 0) && (
        <section className="relative bg-white/95 rounded-2xl sm:rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
          <div className="px-4 py-2.5 bg-[#F0F9FF] border-b border-sky-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
              <span className="font-bold text-[#1E293B]">{customerInfo.customerName}</span>
              <span className="font-mono font-semibold text-[#0369A1]">{customerInfo.whatsappNumber}</span>
              {customerInfo.note && (
                <span className="text-slate-500 truncate max-w-[200px]">· {customerInfo.note}</span>
              )}
            </div>
            <span className="font-mono font-extrabold text-[#0369A1] tabular-nums">
              {formatRupiah(totalAmount)}
            </span>
          </div>

          {cartItems.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-sky-200 mx-auto" />
              <div>
                <p className="font-display text-base font-bold text-[#1E293B]">{copy.emptyCartTitle}</p>
                <p className="text-xs text-[#475569] mt-1">{copy.emptyCartDesc}</p>
              </div>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-sky-100 max-h-[46dvh] overflow-y-auto">
                {cartItems.map(({ product, quantity }) => {
                  const lineSubtotal = product.storePrice * quantity;
                  const maxQty = Math.max(1, product.stockQty || 1);
                  return (
                    <li
                      key={product.id}
                      className="p-3 sm:p-4 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductVisual
                          categorySlug={product.categorySlug}
                          photoUrl={product.primaryPhotoUrl}
                          alt={product.name}
                          fit="contain"
                          className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border border-sky-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display text-xs sm:text-sm font-bold text-[#1E293B] leading-snug line-clamp-1">
                            {product.name}
                          </h3>
                          <p className="text-[11px] text-[#475569] truncate">
                            {product.brand}
                            {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
                            {product.variant ? ` · ${product.variant}` : ''}
                          </p>
                          <p className="font-mono text-xs font-bold text-[#0369A1] tabular-nums">
                            {formatRupiah(lineSubtotal)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center rounded-full border border-sky-200 bg-[#F8FAFC]">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(product.id, -1)}
                            aria-label={`${copy.decQtyAria} ${product.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 rounded-l-full cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold text-[#1E293B] tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            disabled={quantity >= maxQty}
                            onClick={() => onUpdateQuantity(product.id, 1)}
                            aria-label={`${copy.incQtyAria} ${product.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 disabled:opacity-40 rounded-r-full cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`${copy.removeAria} ${product.name}`}
                          className="w-8 h-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="px-4 py-3 bg-[#F0F9FF] border-t border-sky-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span>{copy.subtotalProducts.replace('{{count}}', String(totalItems))}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
                    {formatRupiah(itemsSubtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span>{copy.serviceFeeRow}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
                    {formatRupiah(serviceFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-sky-200 flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#1E293B]">{copy.totalAmountLabel}</span>
                  <span className="font-mono text-lg sm:text-xl font-extrabold text-[#0369A1] tabular-nums">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onAddMoreProducts}
                    className="min-h-[42px] px-3 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>{copy.addMoreBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep2Tab('payment')}
                    className="min-h-[42px] px-3 py-2 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>Pilih Bayar</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 2: PEMBAYARAN & KIRIM PESANAN */}
      {cartItems.length > 0 && step2Tab === 'payment' && (
        <section className="bg-white/95 rounded-2xl sm:rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-3 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-sky-100">
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                {copy.paySectionTitle}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#475569]">
                {copy.sentToIncoming.replace('{{store}}', store.name)}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-bold text-slate-500">{copy.totalAmountLabel}</p>
              <p className="font-mono text-base sm:text-lg font-extrabold text-[#0369A1] tabular-nums">
                {formatRupiah(totalAmount)}
              </p>
            </div>
          </div>

          {activeMethods.length === 0 ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-rose-800">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-bold">{copy.payNoMethodTitle}</p>
                <p className="text-xs mt-0.5">{copy.payNoMethodDesc}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {activeMethods.includes('cash') && (
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('cash')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    selectedPaymentMethod === 'cash'
                      ? 'bg-[#FEF9C3]/75 border-[#FBBF24] ring-2 ring-[#FDE68A]'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] border border-amber-200 text-[#92400E] flex items-center justify-center shrink-0">
                    <Banknote className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-[#1E293B]">{copy.payCashLabel}</p>
                    <p className="text-[11px] text-[#475569]">{copy.payCashDesc}</p>
                  </div>
                </button>
              )}

              {activeMethods.includes('bank_transfer') && (
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('bank_transfer')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    selectedPaymentMethod === 'bank_transfer'
                      ? 'bg-[#E0F2FE] border-[#38BDF8] ring-2 ring-[#BAE6FD]'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-[#1E293B]">
                      {copy.payBankLabel}
                      {paymentSettings.bankName ? ` · ${paymentSettings.bankName}` : ''}
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      {paymentSettings.bankAccountHolder
                        ? `a.n. ${paymentSettings.bankAccountHolder}`
                        : copy.payBankDesc}
                    </p>
                  </div>
                </button>
              )}

              {activeMethods.includes('ewallet_qris') && (
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('ewallet_qris')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    selectedPaymentMethod === 'ewallet_qris'
                      ? 'bg-[#ECFDF5] border-emerald-400 ring-2 ring-emerald-200'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-[#1E293B]">
                      {paymentSettings.ewalletProvider || copy.payQrisLabel}
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      {paymentSettings.qrisMerchantName || copy.payQrisDesc}
                    </p>
                  </div>
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep2Tab('items')}
              className="min-h-[44px] px-4 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Cek Daftar Barang</span>
            </button>

            <button
              type="button"
              disabled={cartItems.length === 0 || activeMethods.length === 0 || submitting}
              onClick={handleSubmitOrder}
              className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed shadow-sm btn-pastel-spring"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Send className="w-4 h-4 shrink-0" />
              )}
              <span>
                {submitting
                  ? copy.submittingBtn
                  : selectedPaymentMethod === 'cash'
                    ? copy.submitBtn
                    : copy.paySubmitOnlineBtn}
              </span>
            </button>
          </div>
        </section>
      )}
    </main>
  );
};
