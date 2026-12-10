import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Loader2,
  Lock,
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
import { formatRupiah, PRIORITY_ORDER_FEE } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  defaultStorePaymentSettingsClient,
  isTrialStore,
  subscribeSingleOrderInFirestore,
  subscribeStorePaymentSettingsInFirestore,
} from '../services/firestoreSync';
import type {
  CartItem,
  CustomerOrderInfo,
  PaymentMethodId,
  SalesOrderRecord,
  StorePaymentSettings,
  StorePublicInfo,
} from '../types';
import {
  dispatchLocalStoreSync,
  STORE_SYNC_WINDOW_EVENT,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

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
    priorityLockedNotice: string;
    priorityTitle: string;
    lockedTag: string;
    lockedDesc: string;
    priorityStep1Desc: string;
    activateShort: string;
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
    priorityRowTitle: string;
    priorityLockedShortDesc: string;
    priorityStep2Desc: string;
    lockedTrialBtn: string;
    activePriorityBtn: string;
    activatePriorityBtn: string;
    subtotalProducts: string;
    priorityFeeRow: string;
    totalAmountLabel: string;
    sentToPriority: string;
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
    priorityLockedNotice: 'Fitur Orderan Prioritas terkunci pada mode Trial Account.',
    priorityTitle: 'Orderan Prioritas',
    lockedTag: '(Terkunci)',
    lockedDesc: 'Terkunci pada mode Trial Account',
    priorityStep1Desc: 'Biaya tambahan persiapan lebih cepat · tercatat pada pesanan toko',
    activateShort: 'Aktifkan (+Rp 10.000)',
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
      'Sentuh tombol Tambahan Belanja di bawah untuk memilih perlengkapan bayi dari katalog.',
    variantLabel: 'Varian:',
    perUnit: 'satuan',
    decQtyAria: 'Kurangi jumlah',
    incQtyAria: 'Tambah jumlah',
    removeAria: 'Hapus',
    subtotalCol: 'Subtotal',
    priorityRowTitle: 'Biaya Tambahan: Orderan Prioritas',
    priorityLockedShortDesc: 'Fitur Orderan Prioritas terkunci pada mode Trial Account',
    priorityStep2Desc:
      'Pesanan diprioritaskan oleh pegawai toko · biaya Rp 10.000 masuk ke rincian pesanan',
    lockedTrialBtn: 'Terkunci (Trial)',
    activePriorityBtn: 'Aktif (+Rp 10.000)',
    activatePriorityBtn: 'Aktifkan Orderan Prioritas',
    subtotalProducts: 'Subtotal Produk ({{count}} barang)',
    priorityFeeRow: 'Biaya Orderan Prioritas',
    totalAmountLabel: 'Total Belanja',
    sentToPriority: 'Pesanan akan langsung dikirim ke Orderan Prioritas pegawai {{store}}',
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
    priorityLockedNotice: '试用账号模式下已锁定优先订单功能。',
    priorityTitle: '优先订单',
    lockedTag: '（已锁定）',
    lockedDesc: '试用账号模式下不可用',
    priorityStep1Desc: '加急备货附加费 · 计入门店订单明细',
    activateShort: '开启 (+Rp 10.000)',
    continueBtn: '继续查看购物明细',
    step2Title: '购物费用明细',
    orderNoLabel: '订单号',
    orderDetailsHeader: '顾客订单详情',
    itemsSelected: '已选 {{count}} 件商品',
    customerNameLabel: '下单人姓名',
    customerNoteLabel: '补充备注',
    editDataBtn: '修改信息',
    emptyCartTitle: '购物清单中暂无商品',
    emptyCartDesc: '点击下方“继续加购”按钮，从目录中选择母婴用品。',
    variantLabel: '款式：',
    perUnit: '件',
    decQtyAria: '减少数量',
    incQtyAria: '增加数量',
    removeAria: '删除',
    subtotalCol: '小计',
    priorityRowTitle: '附加费用：优先订单',
    priorityLockedShortDesc: '试用账号模式下已锁定优先订单功能',
    priorityStep2Desc: '店员将优先处理您的订单 · 附加费 Rp 10.000 计入订单总额',
    lockedTrialBtn: '已锁定（试用）',
    activePriorityBtn: '已开启 (+Rp 10.000)',
    activatePriorityBtn: '开启优先订单',
    subtotalProducts: '商品小计（{{count}} 件）',
    priorityFeeRow: '优先订单费用',
    totalAmountLabel: '应付总额',
    sentToPriority: '订单将直接发送至 {{store}} 店员的优先订单列表',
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
    priorityLockedNotice: 'Priority Order feature is locked in Trial Account mode.',
    priorityTitle: 'Priority Order',
    lockedTag: '(Locked)',
    lockedDesc: 'Locked in Trial Account mode',
    priorityStep1Desc: 'Extra fee for faster preparation · recorded on store order',
    activateShort: 'Enable (+Rp 10,000)',
    continueBtn: 'Continue to Order Summary',
    step2Title: 'Total Purchase Summary',
    orderNoLabel: 'Order No.',
    orderDetailsHeader: 'Customer Order Details',
    itemsSelected: '{{count}} items selected',
    customerNameLabel: 'Customer Name',
    customerNoteLabel: 'Additional Note',
    editDataBtn: 'Edit Info',
    emptyCartTitle: 'No products in your shopping list yet',
    emptyCartDesc: 'Tap Add More Items below to choose baby essentials from the catalog.',
    variantLabel: 'Variant:',
    perUnit: 'unit',
    decQtyAria: 'Decrease quantity',
    incQtyAria: 'Increase quantity',
    removeAria: 'Remove',
    subtotalCol: 'Subtotal',
    priorityRowTitle: 'Additional Fee: Priority Order',
    priorityLockedShortDesc: 'Priority Order feature is locked in Trial Account mode',
    priorityStep2Desc: 'Order prioritized by store staff · Rp 10,000 fee included in summary',
    lockedTrialBtn: 'Locked (Trial)',
    activePriorityBtn: 'Active (+Rp 10,000)',
    activatePriorityBtn: 'Enable Priority Order',
    subtotalProducts: 'Products Subtotal ({{count}} items)',
    priorityFeeRow: 'Priority Order Fee',
    totalAmountLabel: 'Total Amount',
    sentToPriority: 'Order will be sent directly to {{store}} staff Priority Orders',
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
    priorityLockedNotice: 'O Pedido Prioritário está bloqueado no modo Conta Trial.',
    priorityTitle: 'Pedido Prioritário',
    lockedTag: '(Bloqueado)',
    lockedDesc: 'Bloqueado no modo Conta Trial',
    priorityStep1Desc: 'Taxa extra para preparo mais rápido · registrada no pedido',
    activateShort: 'Ativar (+Rp 10.000)',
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
    priorityRowTitle: 'Taxa Adicional: Pedido Prioritário',
    priorityLockedShortDesc: 'O recurso Pedido Prioritário está bloqueado no modo Conta Trial',
    priorityStep2Desc: 'Pedido priorizado pela equipe · taxa Rp 10.000 incluída no resumo',
    lockedTrialBtn: 'Bloqueado (Trial)',
    activePriorityBtn: 'Ativo (+Rp 10.000)',
    activatePriorityBtn: 'Ativar Pedido Prioritário',
    subtotalProducts: 'Subtotal dos Produtos ({{count}} itens)',
    priorityFeeRow: 'Taxa de Pedido Prioritário',
    totalAmountLabel: 'Total da Compra',
    sentToPriority: 'O pedido irá direto para Pedidos Prioritários de {{store}}',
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
    priorityLockedNotice: 'Ciri Pesanan Keutamaan dikunci dalam mod Akaun Percubaan.',
    priorityTitle: 'Pesanan Keutamaan',
    lockedTag: '(Dikunci)',
    lockedDesc: 'Dikunci dalam mod Akaun Percubaan',
    priorityStep1Desc: 'Caj tambahan penyediaan lebih pantas · direkod pada pesanan kedai',
    activateShort: 'Aktifkan (+Rp 10.000)',
    continueBtn: 'Teruskan ke Ringkasan Belian',
    step2Title: 'Ringkasan Jumlah Belian',
    orderNoLabel: 'No. Pesanan',
    orderDetailsHeader: 'Butiran Pesanan Pelanggan',
    itemsSelected: '{{count}} barang dipilih',
    customerNameLabel: 'Nama Pemesan',
    customerNoteLabel: 'Catatan Tambahan',
    editDataBtn: 'Ubah Maklumat',
    emptyCartTitle: 'Belum ada produk dalam senarai belian',
    emptyCartDesc: 'Sentuh butang Tambah Belian di bawah untuk memilih kelengkapan bayi daripada katalog.',
    variantLabel: 'Varian:',
    perUnit: 'unit',
    decQtyAria: 'Kurangkan kuantiti',
    incQtyAria: 'Tambah kuantiti',
    removeAria: 'Padam',
    subtotalCol: 'Subjumlah',
    priorityRowTitle: 'Caj Tambahan: Pesanan Keutamaan',
    priorityLockedShortDesc: 'Ciri Pesanan Keutamaan dikunci dalam mod Akaun Percubaan',
    priorityStep2Desc: 'Pesanan diutamakan oleh kakitangan kedai · caj Rp 10.000 dimasukkan dalam ringkasan',
    lockedTrialBtn: 'Dikunci (Percubaan)',
    activePriorityBtn: 'Aktif (+Rp 10.000)',
    activatePriorityBtn: 'Aktifkan Pesanan Keutamaan',
    subtotalProducts: 'Subjumlah Produk ({{count}} barang)',
    priorityFeeRow: 'Caj Pesanan Keutamaan',
    totalAmountLabel: 'Jumlah Belian',
    sentToPriority: 'Pesanan akan terus dihantar ke Pesanan Keutamaan kakitangan {{store}}',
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
  isPriorityOrderDefault?: boolean;
  isTrialMode?: boolean;
  onSaveCustomerInfo: (info: CustomerOrderInfo) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onAddMoreProducts: () => void;
  onOrderSubmitted?: (order: SalesOrderRecord) => void;
}

function generateOrderNumber(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `SBA-${hh}${mm}${ss}-${rand}`;
}

export const CheckoutReceiptView: React.FC<CheckoutReceiptViewProps> = ({
  store,
  sessionId = '',
  cartItems,
  customerInfo,
  isPriorityOrderDefault = false,
  isTrialMode = false,
  onSaveCustomerInfo,
  onUpdateQuantity,
  onRemoveItem,
  onAddMoreProducts,
  onOrderSubmitted,
}) => {
  const { language, tr } = useI18n();
  const copy = CHECKOUT_COPY[language] || CHECKOUT_COPY.id;
  const priorityLocked = Boolean(isTrialMode || store.isTrial);
  const [nameInput, setNameInput] = useState(customerInfo?.customerName || '');
  const [whatsappInput, setWhatsappInput] = useState(customerInfo?.whatsappNumber || '');
  const [noteInput, setNoteInput] = useState(customerInfo?.note || '');
  const [biodataError, setBiodataError] = useState('');
  const [editingBiodata, setEditingBiodata] = useState(!customerInfo);
  const [isPriorityOrder, setIsPriorityOrder] = useState<boolean>(
    priorityLocked ? false : isPriorityOrderDefault
  );
  const [priorityLockNotice, setPriorityLockNotice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [orderNonce, setOrderNonce] = useState(0);
  const orderNumber = useMemo(() => {
    void orderNonce;
    return generateOrderNumber();
  }, [orderNonce]);

  const [paymentSettings, setPaymentSettings] = useState<StorePaymentSettings>(() =>
    defaultStorePaymentSettingsClient(store.id)
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodId>('cash');
  const [cashSubmittedOrder, setCashSubmittedOrder] = useState<SalesOrderRecord | null>(null);
  const [onlineWaitingOrder, setOnlineWaitingOrder] = useState<SalesOrderRecord | null>(null);
  const [qrisQrDataUrl, setQrisQrDataUrl] = useState('');
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [checkingOnlineStatus, setCheckingOnlineStatus] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const completedCallbackSentRef = useRef<string | null>(null);

  const activeMethods = useMemo<PaymentMethodId[]>(() => {
    if (priorityLocked) {
      return ['cash'];
    }
    const list: PaymentMethodId[] = [];
    if (paymentSettings.cashEnabled) list.push('cash');
    if (paymentSettings.bankTransferEnabled) list.push('bank_transfer');
    if (paymentSettings.ewalletQrisEnabled) list.push('ewallet_qris');
    return list;
  }, [paymentSettings, priorityLocked]);

  useEffect(() => {
    if (activeMethods.length > 0 && !activeMethods.includes(selectedPaymentMethod)) {
      setSelectedPaymentMethod(activeMethods[0]);
    }
  }, [activeMethods, selectedPaymentMethod]);

  useEffect(() => {
    let active = true;
    if (priorityLocked) {
      setPaymentSettings({
        ...defaultStorePaymentSettingsClient(store.id),
        cashEnabled: true,
        bankTransferEnabled: false,
        ewalletQrisEnabled: false,
      });
      return;
    }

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
    if (isFirebaseConfigured && !isTrialStore(store)) {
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
  }, [store, priorityLocked]);

  useEffect(() => {
    if (!isPriorityOrderDefault && priorityLocked) {
      setIsPriorityOrder(false);
    } else if (priorityLocked) {
      setIsPriorityOrder(false);
    } else if (isPriorityOrderDefault) {
      setIsPriorityOrder(true);
    }
  }, [isPriorityOrderDefault, priorityLocked]);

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
  const priorityFee = cartItems.length > 0 && isPriorityOrder ? PRIORITY_ORDER_FEE : 0;
  const totalAmount = itemsSubtotal + priorityFee;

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
    if (isFirebaseConfigured && !isTrialStore(store)) {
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
  }, [onlineWaitingOrder, onOrderSubmitted]);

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
      const nowIso = new Date().toISOString();
      const baseOrderPayload = {
        storeId: store.id,
        store_id: store.id,
        receiptNumber: orderNumber,
        sessionId,
        customerName: customerInfo.customerName,
        whatsappNumber: customerInfo.whatsappNumber,
        note: (customerInfo.note || noteInput || '').trim().slice(0, 300),
        subtotalAmount: itemsSubtotal,
        priorityFee,
        totalAmount,
        isPriorityOrder: priorityFee > 0,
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
        dispatchLocalStoreSync('orders', store.id, order.receiptNumber);
        setCashSubmittedOrder(order);
        return;
      }

      const intent = await dataRepository.createOnlinePaymentIntent({
        storeId: store.id,
        receiptNumber: orderNumber,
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

      dispatchLocalStoreSync('orders', store.id, order.receiptNumber);
      setOnlineWaitingOrder(order);
    } catch (err: any) {
      setSubmitError(err?.message ? tr(err.message) : copy.submitFail);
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
                {cashSubmittedOrder.receiptNumber}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#475569]">{copy.totalAmountLabel}</span>
              <span className="font-mono text-lg font-extrabold text-[#1E293B] tabular-nums">
                {formatRupiah(cashSubmittedOrder.totalAmount)}
              </span>
            </div>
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
                      {onlineWaitingOrder.receiptNumber}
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
                  <div className="flex items-center justify-between">
                    <span className="text-[#475569]">{copy.totalAmountLabel}</span>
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

                {/* Amount & Ref Summary */}
                <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#475569]">{copy.orderNoLabel}</span>
                    <span className="font-mono text-sm font-extrabold text-[#0369A1]">
                      {onlineWaitingOrder.receiptNumber}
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

            <div className="pt-1 space-y-2">
              <div className="relative">
                <button
                  type="button"
                  aria-disabled={priorityLocked}
                  onClick={() => {
                    if (priorityLocked) {
                      setPriorityLockNotice(copy.priorityLockedNotice);
                      return;
                    }
                    setPriorityLockNotice('');
                    setIsPriorityOrder((prev) => !prev);
                  }}
                  className={`w-full min-h-[52px] pl-4 pr-10 py-3 rounded-2xl border text-left flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 transition-all ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-[#FFFBEB] border-[#FCD34D] cursor-pointer'
                        : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    {priorityLocked && <Lock className="w-4 h-4 text-slate-400 shrink-0" />}
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          priorityLocked ? 'text-slate-500' : 'text-[#1E293B]'
                        }`}
                      >
                        {copy.priorityTitle} {priorityLocked ? copy.lockedTag : ''}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {priorityLocked ? copy.lockedDesc : copy.priorityStep1Desc}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[#0369A1] tabular-nums shrink-0">
                    {priorityLocked ? (
                      <Lock className="w-4 h-4 text-slate-400" />
                    ) : isPriorityOrder ? (
                      `+${formatRupiah(PRIORITY_ORDER_FEE)}`
                    ) : (
                      copy.activateShort
                    )}
                  </span>
                </button>
                <TrialInfoBadge enabled={priorityLocked} featureKey="priority_order" />
              </div>

              {priorityLockNotice && (
                <div
                  role="status"
                  className="px-3.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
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

  // STEP 2: Rincian Total Belanja -> Submit Order to Store
  return (
    <main className="max-w-4xl 2xl:max-w-[1200px] mx-auto px-3.5 sm:px-6 pt-5 sm:pt-10 pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pastel-enter">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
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
              {copy.step2Title}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {store.name} · {copy.orderNoLabel} <span className="font-mono">{orderNumber}</span>
            </p>
          </div>
        </div>
      </div>

      {submitError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {submitError}
        </div>
      )}

      {/* Purchase Cost Breakdown Card with Customer Info */}
      <section className="relative bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_18px_48px_rgba(148,163,184,0.18)] animate-pastel-enter stagger-1">
        <TrialInfoBadge
          enabled={priorityLocked}
          featureKey="checkout_summary"
          positionClass="top-3 right-3"
        />
        <div className="px-5 sm:px-6 py-4 pr-12 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200 text-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0284C7]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold">
              {copy.orderDetailsHeader}
            </h2>
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#0369A1] tabular-nums">
            {copy.itemsSelected.replace('{{count}}', String(totalItems))}
          </span>
        </div>

        {/* Customer Biodata Summary */}
        <div className="px-5 sm:px-6 py-4 bg-[#F0F9FF] border-b border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-8">
            <div>
              <p className="text-xs text-[#475569]">{copy.customerNameLabel}</p>
              <p className="text-sm sm:text-base font-bold text-[#1E293B]">
                {customerInfo.customerName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569]">{copy.waLabel}</p>
              <p className="font-mono text-sm sm:text-base font-bold text-[#0369A1]">
                {customerInfo.whatsappNumber}
              </p>
            </div>
            {customerInfo.note && (
              <div className="sm:col-span-2">
                <p className="text-xs text-[#475569]">{copy.customerNoteLabel}</p>
                <p className="text-xs sm:text-sm text-[#475569]">{customerInfo.note}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingBiodata(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0 btn-pastel-spring"
          >
            <Pencil className="w-3.5 h-3.5" />
            {copy.editDataBtn}
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <ShoppingBag className="w-12 h-12 text-sky-200 mx-auto" />
            <div>
              <p className="font-display text-lg font-bold text-[#1E293B]">{copy.emptyCartTitle}</p>
              <p className="text-sm text-[#475569] mt-1">{copy.emptyCartDesc}</p>
            </div>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-sky-100">
              {cartItems.map(({ product, quantity }) => {
                const lineSubtotal = product.storePrice * quantity;
                const maxQty = Math.max(1, product.stockQty || 1);
                return (
                  <li
                    key={product.id}
                    className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <ProductVisual
                        categorySlug={product.categorySlug}
                        photoUrl={product.primaryPhotoUrl}
                        alt={product.name}
                        fit="contain"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-sky-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#475569] break-words leading-snug">
                          {product.brand}
                          {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
                        </p>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#1E293B] leading-snug">
                          {product.name}
                        </h3>
                        {product.variant && (
                          <p className="text-xs text-[#475569]">
                            {copy.variantLabel} {product.variant}
                          </p>
                        )}
                        <p className="font-mono text-sm font-semibold text-[#0369A1] tabular-nums mt-1">
                          {formatRupiah(product.storePrice)} / {copy.perUnit}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 sm:gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-sky-100">
                      <div className="inline-flex items-center rounded-full border border-sky-200 bg-[#F8FAFC] shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`${copy.decQtyAria} ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 rounded-l-full cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-9 sm:w-10 text-center font-mono text-sm font-bold text-[#1E293B] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= maxQty}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          aria-label={`${copy.incQtyAria} ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-[#1E293B] hover:bg-sky-100 disabled:opacity-40 rounded-r-full cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-right min-w-0 sm:min-w-[110px]">
                        <p className="text-[11px] text-[#475569]">{copy.subtotalCol}</p>
                        <p className="font-mono text-sm sm:text-base font-bold text-[#1E293B] tabular-nums">
                          {formatRupiah(lineSubtotal)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`${copy.removeAria} ${product.name}`}
                        className="w-10 h-10 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Additional Fee Row: Orderan Prioritas (+Rp 10.000) */}
            <div className="px-5 sm:px-6 py-4 bg-white border-t border-sky-100 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#1E293B]">
                    {copy.priorityRowTitle} {priorityLocked ? copy.lockedTag : ''}
                  </p>
                  <p className="text-xs text-[#475569]">
                    {priorityLocked ? copy.priorityLockedShortDesc : copy.priorityStep2Desc}
                  </p>
                </div>
                <button
                  type="button"
                  aria-disabled={priorityLocked}
                  onClick={() => {
                    if (priorityLocked) {
                      setPriorityLockNotice(copy.priorityLockedNotice);
                      return;
                    }
                    setPriorityLockNotice('');
                    setIsPriorityOrder((prev) => !prev);
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 btn-pastel-spring ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#78350F] cursor-pointer'
                        : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-sky-50 cursor-pointer'
                  }`}
                >
                  {priorityLocked && <Lock className="w-4 h-4 shrink-0" />}
                  <span>
                    {priorityLocked
                      ? copy.lockedTrialBtn
                      : isPriorityOrder
                        ? copy.activePriorityBtn
                        : copy.activatePriorityBtn}
                  </span>
                </button>
              </div>
              {priorityLockNotice && (
                <div
                  role="status"
                  className="px-3.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-5 bg-[#F0F9FF] border-t border-sky-200 space-y-3">
              <div className="flex items-center justify-between text-sm text-[#475569]">
                <span>{copy.subtotalProducts.replace('{{count}}', String(totalItems))}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(itemsSubtotal)}
                </span>
              </div>

              {priorityFee > 0 && (
                <div className="flex items-center justify-between text-sm text-[#0369A1]">
                  <span className="font-semibold">{copy.priorityFeeRow}</span>
                  <span className="font-mono font-bold tabular-nums">
                    + {formatRupiah(priorityFee)}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#1E293B]">{copy.totalAmountLabel}</p>
                  <p className="text-xs text-[#475569]">
                    {(isPriorityOrder ? copy.sentToPriority : copy.sentToIncoming).replace(
                      '{{store}}',
                      store.name
                    )}
                  </p>
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0369A1] tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Payment Method Selector (real-time from Owner settings, filtered to active methods only) */}
      {cartItems.length > 0 && (
        <section className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-enter stagger-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              {copy.paySectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              {priorityLocked ? copy.payTrialCashOnly : copy.paySectionSubtitle}
            </p>
          </div>

          {activeMethods.length === 0 ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-800">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold">{copy.payNoMethodTitle}</p>
                <p className="text-xs mt-0.5">{copy.payNoMethodDesc}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activeMethods.includes('cash') && (
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('cash')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    selectedPaymentMethod === 'cash'
                      ? 'bg-[#FEF9C3]/75 border-[#FBBF24] ring-2 ring-[#FDE68A]'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-amber-200 text-[#92400E] flex items-center justify-center shrink-0">
                    <Banknote className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1E293B]">{copy.payCashLabel}</p>
                    <p className="text-xs text-[#475569] mt-0.5">{copy.payCashDesc}</p>
                  </div>
                </button>
              )}

              {activeMethods.includes('bank_transfer') && (
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod('bank_transfer')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    selectedPaymentMethod === 'bank_transfer'
                      ? 'bg-[#E0F2FE] border-[#38BDF8] ring-2 ring-[#BAE6FD]'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-10 h-10 rounded-xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1E293B]">
                      {copy.payBankLabel}
                      {paymentSettings.bankName ? ` · ${paymentSettings.bankName}` : ''}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">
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
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    selectedPaymentMethod === 'ewallet_qris'
                      ? 'bg-[#ECFDF5] border-emerald-400 ring-2 ring-emerald-200'
                      : 'bg-[#F8FAFC] border-sky-200 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <span className="w-10 h-10 rounded-xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <QrCode className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1E293B]">
                      {paymentSettings.ewalletProvider || copy.payQrisLabel}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {paymentSettings.qrisMerchantName || copy.payQrisDesc}
                    </p>
                  </div>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Side-by-side Action Row: Stacked on narrow phones, side-by-side on sm+ */}
      <section aria-label={copy.actionMenuAria} className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onAddMoreProducts}
          className="min-h-[52px] sm:min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_24px_rgba(148,163,184,0.16)] btn-pastel-spring"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>{copy.addMoreBtn}</span>
        </button>

        <button
          type="button"
          disabled={cartItems.length === 0 || activeMethods.length === 0 || submitting}
          onClick={handleSubmitOrder}
          className="min-h-[52px] sm:min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] disabled:from-slate-200 disabled:to-slate-200 disabled:border-slate-200 disabled:text-slate-400 text-[#1E293B] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_10px_26px_rgba(251,191,36,0.25)] btn-pastel-spring"
        >
          {submitting ? (
            <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
          ) : (
            <Send className="w-5 h-5 shrink-0" />
          )}
          <span>
            {submitting
              ? copy.submittingBtn
              : selectedPaymentMethod === 'cash'
                ? copy.submitBtn
                : copy.paySubmitOnlineBtn}
          </span>
        </button>
      </section>
    </main>
  );
};
