import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  BluetoothConnected,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Inbox,
  Loader2,
  Lock,
  Package,
  Phone,
  Printer,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { formatRupiah } from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type { OrderHistoryPeriod, SalesOrderRecord, StorePublicInfo } from '../types';
import {
  type BluetoothPrinterStatus,
  buildReceiptTextLines,
  connectAndPrintBluetoothReceipt,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  format24HourDateTime,
  format24HourTime,
  getCachedPrinterStatus,
  salesOrderToReceiptPayload,
  subscribePrinterStatus,
} from '../utils/bluetoothPrinter';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';

interface NoticePayload {
  type: 'ok' | 'err';
  text: string;
}

const ORDERS_COPY: Record<
  AppLanguage,
  {
    disconnectedMsg: string;
    sampleStoreName: string;
    sampleCustomer: string;
    sampleProduct: string;
    sampleTitle: string;
    printerTitle: string;
    statusLabel: string;
    connected: string;
    notConnected: string;
    deviceLabel: string;
    readyToPrint: (device: string) => string;
    btReadyDesc: string;
    btUnsupportedDesc: string;
    previewReceiptBtn: string;
    disconnectPrinterBtn: string;
    connectingBtn: string;
    connectPrinterBtn: string;
    previewModalTitle: string;
    previewModalDesc: string;
    closePreviewAria: string;
    testBrowserPrintBtn: string;
    closeBtn: string;
    reviewOrderSub: string;
    historyDetailSub: string;
    defaultCustomer: string;
    closeDetailAria: string;
    customerNameLabel: string;
    phoneLabel: string;
    paymentStatusLabel: string;
    orderTimeLabel: string;
    printedAtLabel: string;
    itemDetailsTitle: (count: number) => string;
    subtotalLabel: string;
    serviceFeeLabel: string;
    totalTransactionLabel: string;
    processingBtn: string;
    printReceiptBtn: string;
    printingBtn: string;
    fallbackTitle: string;
    fallbackOrderPrefix: string;
    closeFallbackAria: string;
    fallbackInstruction: (customer: string) => { before: string; middle: string; after: string };
    historyTitleWord: string;
    printViaBrowserBtn: string;
    confirmSimBtn: string;
    movedToHistoryMsg: (base: string, receiptNo: string) => string;
    prepPrintErr: string;
    browserPrintedMsg: (receiptNo: string) => string;
    simConfirmedMsg: (receiptNo: string) => string;
    incomingOrdersHeader: (storeName: string) => string;
    incomingDesc: { p1: string; b1: string; p2: string };
    refreshBtn: (count: number) => string;
    loadingIncoming: string;
    emptyIncomingTitle: string;
    emptyIncomingDesc: { p1: string; b1: string; p2: string };
    itemsUnit: string;
    reviewOrderBtn: string;
    loadHistoryErr: string;
    periodDaily: string;
    periodWeekly: string;
    periodMonthly: string;
    historyHeader: (storeName: string) => string;
    historySubtitle: string;
    refreshHistoryAria: string;
    refreshShortBtn: string;
    orderCountLabel: (periodLabel: string) => string;
    totalTxValueLabel: string;
    loadingHistory: string;
    emptyHistoryTitle: string;
    emptyHistoryDesc: { p1: string; b1: string; p2: string };
    viewDetailArrow: string;
    payStatusCash: string;
    payStatusPaid: string;
    payStatusWaitingOnline: string;
    payStatusFailed: string;
    unpaidPrintBlockedShort: string;
    unpaidPrintBlockedDesc: string;
    verifyPaymentBtn: string;
    verifyingPaymentBtn: string;
    simulateWebhookBtn: string;
    simulatingWebhookBtn: string;
    verifyPaymentOkMsg: (receiptNo: string) => string;
    simulateWebhookOkMsg: (receiptNo: string) => string;
  }
> = {
  id: {
    disconnectedMsg: 'Koneksi printer Bluetooth telah diputus.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Contoh Konsumen',
    sampleProduct: 'Minyak Goreng 1L',
    sampleTitle: 'Contoh Struk Toko',
    printerTitle: 'Connect Printer Kasir',
    statusLabel: 'Status',
    connected: 'Terhubung',
    notConnected: 'Belum Terhubung',
    deviceLabel: 'Perangkat',
    readyToPrint: (device) => `Siap mencetak struk langsung ke ${device}.`,
    btReadyDesc:
      'Hubungkan printer thermal Bluetooth (58mm/80mm) via Web Bluetooth API, atau pakai fallback Cetak Browser / Simulasi Struk.',
    btUnsupportedDesc:
      'Browser/perangkat ini belum mendukung Web Bluetooth langsung. Saat klik Cetak Struk, sistem otomatis membuka Preview & Cetak Browser / Simulasi Struk.',
    previewReceiptBtn: 'Preview Format Struk',
    disconnectPrinterBtn: 'Putuskan Printer',
    connectingBtn: 'Menyambungkan...',
    connectPrinterBtn: 'Connect Printer',
    previewModalTitle: 'Preview Format Struk Kasir',
    previewModalDesc: 'Fallback cetak browser / simulasi untuk perangkat non-Bluetooth',
    closePreviewAria: 'Tutup preview struk',
    testBrowserPrintBtn: 'Cetak Test Browser',
    closeBtn: 'Tutup',
    reviewOrderSub: 'Review Orderan Masuk',
    historyDetailSub: 'Detail History Orderan',
    defaultCustomer: 'Konsumen Toko',
    closeDetailAria: 'Tutup detail order',
    customerNameLabel: 'Nama Konsumen',
    phoneLabel: 'No. HP',
    paymentStatusLabel: 'Status Pembayaran',
    orderTimeLabel: 'Waktu Order Masuk (24 Jam)',
    printedAtLabel: 'Dicetak',
    itemDetailsTitle: (count) => `Rincian Barang (${count} item)`,
    subtotalLabel: 'Subtotal Barang',
    serviceFeeLabel: 'Biaya Layanan Aplikasi',
    totalTransactionLabel: 'Total Transaksi',
    processingBtn: 'Memproses...',
    printReceiptBtn: 'Cetak Struk',
    printingBtn: 'Mencetak...',
    fallbackTitle: 'Preview & Cetak Struk Cadangan',
    fallbackOrderPrefix: 'Order',
    closeFallbackAria: 'Tutup modal cetak cadangan',
    fallbackInstruction: (customer) => ({
      before: 'Pilih salah satu metode cetak di bawah ini untuk menyelesaikan orderan ',
      middle: `${customer} dan memindahkannya ke `,
      after: ':',
    }),
    historyTitleWord: 'History Orderan',
    printViaBrowserBtn: 'Cetak via Browser',
    confirmSimBtn: 'Konfirmasi Simulasi Struk',
    movedToHistoryMsg: (base, receiptNo) => `${base} Order ${receiptNo} dipindahkan ke History Orderan.`,
    prepPrintErr: 'Terjadi kendala saat menyiapkan cetak struk.',
    browserPrintedMsg: (receiptNo) =>
      `Struk ${receiptNo} dicetak melalui browser dan dipindahkan ke History Orderan.`,
    simConfirmedMsg: (receiptNo) =>
      `Order ${receiptNo} dikonfirmasi (Simulasi Struk) dan dipindahkan ke History Orderan.`,
    incomingOrdersHeader: (storeName) => `Orderan Masuk · ${storeName}`,
    incomingDesc: {
      p1: 'Daftar pesanan aktif dari konsumen toko ini. Setelah cetak struk selesai, pesanan otomatis berpindah ke ',
      b1: 'History Orderan',
      p2: '.',
    },
    refreshBtn: (count) => `Muat Ulang (${count})`,
    loadingIncoming: 'Memuat daftar orderan masuk...',
    emptyIncomingTitle: 'Belum ada orderan masuk saat ini',
    emptyIncomingDesc: {
      p1: 'Saat konsumen mengirim pesanan melalui tombol ',
      b1: 'Kirim Orderan',
      p2: ', pesanan akan langsung tampil di sini secara otomatis.',
    },
    itemsUnit: 'barang',
    reviewOrderBtn: 'Review Orderan',
    loadHistoryErr: 'Gagal memuat arsip history orderan.',
    periodDaily: 'Harian',
    periodWeekly: 'Mingguan',
    periodMonthly: 'Bulanan',
    historyHeader: (storeName) => `History Orderan · ${storeName}`,
    historySubtitle:
      'Arsip internal pesanan yang sudah dicetak struknya. Klik baris mana saja untuk melihat detail item dan jam 24 jam lengkap.',
    refreshHistoryAria: 'Muat ulang history orderan',
    refreshShortBtn: 'Segarkan',
    orderCountLabel: (periodLabel) => `Jumlah Orderan (${periodLabel})`,
    totalTxValueLabel: 'Total Nilai Transaksi',
    loadingHistory: 'Memuat history orderan...',
    emptyHistoryTitle: 'Belum ada orderan selesai cetak pada periode ini',
    emptyHistoryDesc: {
      p1: 'Orderan dari tab ',
      b1: 'Orderan Masuk',
      p2: ' yang sudah selesai dicetak struknya akan otomatis masuk ke arsip ini.',
    },
    viewDetailArrow: 'Lihat Detail →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Sudah Dibayar',
    payStatusWaitingOnline: 'Menunggu Pembayaran',
    payStatusFailed: 'Gagal / Kedaluwarsa',
    unpaidPrintBlockedShort: 'Tunggu pembayaran online selesai sebelum cetak struk.',
    unpaidPrintBlockedDesc:
      'Pembayaran online untuk order ini masih menunggu penyelesaian. Cetak struk aktif setelah pembayaran selesai dikonfirmasi.',
    verifyPaymentBtn: 'Konfirmasi Sudah Dibayar',
    verifyingPaymentBtn: 'Memverifikasi...',
    simulateWebhookBtn: 'Simulasi Webhook Lunas (Test)',
    simulatingWebhookBtn: 'Menjalankan Simulasi...',
    verifyPaymentOkMsg: (receiptNo) =>
      `Pembayaran order ${receiptNo} dikonfirmasi Sudah Dibayar dan siap dikemas.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `Simulasi webhook LUNAS berhasil untuk order ${receiptNo}.`,
  },
  zh: {
    disconnectedMsg: '蓝牙打印机连接已断开。',
    sampleStoreName: 'Duluin',
    sampleCustomer: '示例顾客',
    sampleProduct: '食用油 1L',
    sampleTitle: '门店小票示例',
    printerTitle: '连接收银打印机',
    statusLabel: '状态',
    connected: '已连接',
    notConnected: '未连接',
    deviceLabel: '设备',
    readyToPrint: (device) => `已准备直接打印小票至 ${device}。`,
    btReadyDesc:
      '通过 Web Bluetooth API 连接蓝牙热敏打印机 (58mm/80mm)，或使用备用浏览器打印 / 模拟小票。',
    btUnsupportedDesc:
      '当前浏览器/设备暂不支持直接 Web Bluetooth。点击打印小票时，系统将自动打开预览与浏览器打印 / 模拟小票。',
    previewReceiptBtn: '预览小票格式',
    disconnectPrinterBtn: '断开打印机',
    connectingBtn: '正在连接...',
    connectPrinterBtn: '连接打印机',
    previewModalTitle: '收银小票格式预览',
    previewModalDesc: '适用于非蓝牙设备的浏览器打印 / 模拟备用方案',
    closePreviewAria: '关闭小票预览',
    testBrowserPrintBtn: '浏览器测试打印',
    closeBtn: '关闭',
    reviewOrderSub: '审核新订单',
    historyDetailSub: '历史订单详情',
    defaultCustomer: '门店顾客',
    closeDetailAria: '关闭订单详情',
    customerNameLabel: '顾客姓名',
    phoneLabel: '手机号',
    paymentStatusLabel: '付款状态',
    orderTimeLabel: '下单时间（24小时制）',
    printedAtLabel: '打印时间',
    itemDetailsTitle: (count) => `商品明细（共 ${count} 件）`,
    subtotalLabel: '商品小计',
    serviceFeeLabel: '应用服务费',
    totalTransactionLabel: '交易总额',
    processingBtn: '处理中...',
    printReceiptBtn: '打印小票',
    printingBtn: '打印中...',
    fallbackTitle: '备用小票预览与打印',
    fallbackOrderPrefix: '订单',
    closeFallbackAria: '关闭备用打印弹窗',
    fallbackInstruction: (customer) => ({
      before: '请选择下方一种打印方式以完成顾客 ',
      middle: `${customer} 的订单并移至`,
      after: '：',
    }),
    historyTitleWord: '历史订单',
    printViaBrowserBtn: '通过浏览器打印',
    confirmSimBtn: '确认模拟小票',
    movedToHistoryMsg: (base, receiptNo) => `${base} 订单 ${receiptNo} 已移至历史订单。`,
    prepPrintErr: '准备打印小票时出现问题。',
    browserPrintedMsg: (receiptNo) => `小票 ${receiptNo} 已通过浏览器打印并移至历史订单。`,
    simConfirmedMsg: (receiptNo) => `订单 ${receiptNo} 已确认（模拟小票）并移至历史订单。`,
    incomingOrdersHeader: (storeName) => `新进订单 · ${storeName}`,
    incomingDesc: {
      p1: '本店顾客的待处理订单列表。打印小票完成后，订单将自动移至',
      b1: '历史订单',
      p2: '。',
    },
    refreshBtn: (count) => `刷新 (${count})`,
    loadingIncoming: '正在加载新进订单列表...',
    emptyIncomingTitle: '暂无新进订单',
    emptyIncomingDesc: {
      p1: '当顾客发送订单后，订单将自动显示在此处。',
      b1: '',
      p2: '',
    },
    itemsUnit: '件商品',
    reviewOrderBtn: '查看订单',
    loadHistoryErr: '加载历史订单存档失败。',
    periodDaily: '每日',
    periodWeekly: '每周',
    periodMonthly: '每月',
    historyHeader: (storeName) => `历史订单 · ${storeName}`,
    historySubtitle: '已打印小票的内部订单存档。点击任意一行可查看商品明细与完整24小时时间。',
    refreshHistoryAria: '刷新历史订单',
    refreshShortBtn: '刷新',
    orderCountLabel: (periodLabel) => `订单数量（${periodLabel}）`,
    totalTxValueLabel: '交易总金额',
    loadingHistory: '正在加载历史订单...',
    emptyHistoryTitle: '该时段暂无已打印订单',
    emptyHistoryDesc: {
      p1: '在',
      b1: '新进订单',
      p2: '标签页中完成打印小票的订单将自动归档至此。',
    },
    viewDetailArrow: '查看详情 →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Sudah Dibayar',
    payStatusWaitingOnline: 'Menunggu Pembayaran',
    payStatusFailed: 'Gagal',
    unpaidPrintBlockedShort: '请等待在线付款完成后再打印小票。',
    unpaidPrintBlockedDesc: '该在线订单仍在等待付款中，付款确认后即可打印小票。',
    verifyPaymentBtn: '确认已付款',
    verifyingPaymentBtn: '正在验证...',
    simulateWebhookBtn: '模拟已付款 (测试)',
    simulatingWebhookBtn: '正在模拟...',
    verifyPaymentOkMsg: (receiptNo) => `订单 ${receiptNo} 已确认付款。`,
    simulateWebhookOkMsg: (receiptNo) => `订单 ${receiptNo} 模拟付款成功。`,
  },
  en: {
    disconnectedMsg: 'Bluetooth printer connection disconnected.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Sample Customer',
    sampleProduct: 'Cooking Oil 1L',
    sampleTitle: 'Sample Store Receipt',
    printerTitle: 'Connect POS Printer',
    statusLabel: 'Status',
    connected: 'Connected',
    notConnected: 'Not Connected',
    deviceLabel: 'Device',
    readyToPrint: (device) => `Ready to print receipts directly to ${device}.`,
    btReadyDesc:
      'Connect a Bluetooth thermal printer (58mm/80mm) via Web Bluetooth API, or use Browser Print / Receipt Simulation fallback.',
    btUnsupportedDesc:
      'This browser/device does not support direct Web Bluetooth yet. Clicking Print Receipt opens Browser Print / Receipt Simulation automatically.',
    previewReceiptBtn: 'Preview Receipt Format',
    disconnectPrinterBtn: 'Disconnect Printer',
    connectingBtn: 'Connecting...',
    connectPrinterBtn: 'Connect Printer',
    previewModalTitle: 'POS Receipt Format Preview',
    previewModalDesc: 'Browser print / simulation fallback for non-Bluetooth devices',
    closePreviewAria: 'Close receipt preview',
    testBrowserPrintBtn: 'Test Browser Print',
    closeBtn: 'Close',
    reviewOrderSub: 'Review Incoming Order',
    historyDetailSub: 'Order History Details',
    defaultCustomer: 'Store Customer',
    closeDetailAria: 'Close order details',
    customerNameLabel: 'Customer Name',
    phoneLabel: 'Phone Number',
    paymentStatusLabel: 'Payment Status',
    orderTimeLabel: 'Order Received Time (24-Hour)',
    printedAtLabel: 'Printed',
    itemDetailsTitle: (count) => `Item Breakdown (${count} items)`,
    subtotalLabel: 'Items Subtotal',
    serviceFeeLabel: 'App Service Fee',
    totalTransactionLabel: 'Transaction Total',
    processingBtn: 'Processing...',
    printReceiptBtn: 'Print Receipt',
    printingBtn: 'Printing...',
    fallbackTitle: 'Receipt Preview & Fallback Print',
    fallbackOrderPrefix: 'Order',
    closeFallbackAria: 'Close fallback print modal',
    fallbackInstruction: (customer) => ({
      before: 'Choose one of the print methods below to complete ',
      middle: `${customer}'s order and move it to `,
      after: ':',
    }),
    historyTitleWord: 'Order History',
    printViaBrowserBtn: 'Print via Browser',
    confirmSimBtn: 'Confirm Receipt Simulation',
    movedToHistoryMsg: (base, receiptNo) => `${base} Order ${receiptNo} moved to Order History.`,
    prepPrintErr: 'An issue occurred while preparing the receipt print.',
    browserPrintedMsg: (receiptNo) =>
      `Receipt ${receiptNo} printed via browser and moved to Order History.`,
    simConfirmedMsg: (receiptNo) =>
      `Order ${receiptNo} confirmed (Receipt Simulation) and moved to Order History.`,
    incomingOrdersHeader: (storeName) => `Incoming Orders · ${storeName}`,
    incomingDesc: {
      p1: 'Active orders from customers at this store. Once receipt printing finishes, orders automatically move to ',
      b1: 'Order History',
      p2: '.',
    },
    refreshBtn: (count) => `Refresh (${count})`,
    loadingIncoming: 'Loading incoming orders...',
    emptyIncomingTitle: 'No incoming orders right now',
    emptyIncomingDesc: {
      p1: 'When a customer submits an order using ',
      b1: 'Submit Order',
      p2: ', it will automatically appear here.',
    },
    itemsUnit: 'items',
    reviewOrderBtn: 'Review Order',
    loadHistoryErr: 'Failed to load order history archive.',
    periodDaily: 'Daily',
    periodWeekly: 'Weekly',
    periodMonthly: 'Monthly',
    historyHeader: (storeName) => `Order History · ${storeName}`,
    historySubtitle:
      'Internal archive of orders with printed receipts. Click any row to inspect item details and full 24-hour timestamps.',
    refreshHistoryAria: 'Refresh order history',
    refreshShortBtn: 'Refresh',
    orderCountLabel: (periodLabel) => `Total Orders (${periodLabel})`,
    totalTxValueLabel: 'Total Transaction Value',
    loadingHistory: 'Loading order history...',
    emptyHistoryTitle: 'No printed orders in this period yet',
    emptyHistoryDesc: {
      p1: 'Orders from the ',
      b1: 'Incoming Orders',
      p2: ' tab whose receipts have been printed will automatically appear here.',
    },
    viewDetailArrow: 'View Details →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Sudah Dibayar',
    payStatusWaitingOnline: 'Menunggu Pembayaran',
    payStatusFailed: 'Gagal',
    unpaidPrintBlockedShort: 'Wait for online payment to finish before printing.',
    unpaidPrintBlockedDesc:
      'This online order is still awaiting payment. Receipt printing unlocks once payment is confirmed.',
    verifyPaymentBtn: 'Confirm Paid',
    verifyingPaymentBtn: 'Verifying...',
    simulateWebhookBtn: 'Simulate Paid Webhook (Test)',
    simulatingWebhookBtn: 'Simulating...',
    verifyPaymentOkMsg: (receiptNo) =>
      `Order ${receiptNo} payment confirmed and ready to pack.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `Sandbox webhook PAID succeeded for order ${receiptNo}.`,
  },
  pt: {
    disconnectedMsg: 'Ligação à impressora Bluetooth terminada.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Cliente Exemplo',
    sampleProduct: 'Óleo de Cozinha 1L',
    sampleTitle: 'Exemplo de Recibo da Loja',
    printerTitle: 'Ligar Impressora POS',
    statusLabel: 'Estado',
    connected: 'Ligada',
    notConnected: 'Não Ligada',
    deviceLabel: 'Dispositivo',
    readyToPrint: (device) => `Pronta para imprimir recibos diretamente em ${device}.`,
    btReadyDesc:
      'Ligue uma impressora térmica Bluetooth (58mm/80mm) via Web Bluetooth API ou utilize Impressão do Navegador / Simulação de Recibo.',
    btUnsupportedDesc:
      'Este navegador/dispositivo ainda não suporta Web Bluetooth direto. Ao clicar em Imprimir Recibo, abre-se a Pré-visualização e Impressão do Navegador.',
    previewReceiptBtn: 'Pré-visualizar Formato',
    disconnectPrinterBtn: 'Desligar Impressora',
    connectingBtn: 'A ligar...',
    connectPrinterBtn: 'Ligar Impressora',
    previewModalTitle: 'Pré-visualização do Recibo POS',
    previewModalDesc: 'Alternativa de impressão no navegador / simulação sem Bluetooth',
    closePreviewAria: 'Fechar pré-visualização do recibo',
    testBrowserPrintBtn: 'Teste de Impressão no Navegador',
    closeBtn: 'Fechar',
    reviewOrderSub: 'Rever Pedido Recebido',
    historyDetailSub: 'Detalhes do Histórico de Pedidos',
    defaultCustomer: 'Cliente da Loja',
    closeDetailAria: 'Fechar detalhes do pedido',
    customerNameLabel: 'Nome do Cliente',
    phoneLabel: 'Telefone',
    paymentStatusLabel: 'Estado do Pagamento',
    orderTimeLabel: 'Hora do Pedido (24 Horas)',
    printedAtLabel: 'Impresso',
    itemDetailsTitle: (count) => `Detalhes dos Artigos (${count} itens)`,
    subtotalLabel: 'Subtotal dos Artigos',
    serviceFeeLabel: 'Taxa de Serviço do App',
    totalTransactionLabel: 'Total da Transação',
    processingBtn: 'A processar...',
    printReceiptBtn: 'Imprimir Recibo',
    printingBtn: 'A imprimir...',
    fallbackTitle: 'Pré-visualização e Impressão Alternativa',
    fallbackOrderPrefix: 'Pedido',
    closeFallbackAria: 'Fechar modal de impressão alternativa',
    fallbackInstruction: (customer) => ({
      before: 'Escolha um método abaixo para concluir o pedido de ',
      middle: `${customer} e movê-lo para `,
      after: ':',
    }),
    historyTitleWord: 'Histórico de Pedidos',
    printViaBrowserBtn: 'Imprimir no Navegador',
    confirmSimBtn: 'Confirmar Simulação de Recibo',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} Pedido ${receiptNo} movido para o Histórico de Pedidos.`,
    prepPrintErr: 'Ocorreu um problema ao preparar a impressão do recibo.',
    browserPrintedMsg: (receiptNo) =>
      `Recibo ${receiptNo} impresso no navegador e movido para o Histórico de Pedidos.`,
    simConfirmedMsg: (receiptNo) =>
      `Pedido ${receiptNo} confirmado (Simulação) e movido para o Histórico de Pedidos.`,
    incomingOrdersHeader: (storeName) => `Pedidos Recebidos · ${storeName}`,
    incomingDesc: {
      p1: 'Lista de pedidos ativos desta loja. Após imprimir o recibo, o pedido passa automaticamente para ',
      b1: 'Histórico de Pedidos',
      p2: '.',
    },
    refreshBtn: (count) => `Atualizar (${count})`,
    loadingIncoming: 'A carregar pedidos recebidos...',
    emptyIncomingTitle: 'Sem pedidos recebidos neste momento',
    emptyIncomingDesc: {
      p1: 'Quando um cliente enviar um pedido através do botão ',
      b1: 'Enviar Pedido',
      p2: ', aparecerá aqui automaticamente.',
    },
    itemsUnit: 'artigos',
    reviewOrderBtn: 'Rever Pedido',
    loadHistoryErr: 'Falha ao carregar o arquivo de histórico de pedidos.',
    periodDaily: 'Diário',
    periodWeekly: 'Semanal',
    periodMonthly: 'Mensal',
    historyHeader: (storeName) => `Histórico de Pedidos · ${storeName}`,
    historySubtitle:
      'Arquivo interno de pedidos com recibo impresso. Clique numa linha para ver detalhes e hora 24h.',
    refreshHistoryAria: 'Atualizar histórico de pedidos',
    refreshShortBtn: 'Atualizar',
    orderCountLabel: (periodLabel) => `Total de Pedidos (${periodLabel})`,
    totalTxValueLabel: 'Valor Total de Transações',
    loadingHistory: 'A carregar histórico de pedidos...',
    emptyHistoryTitle: 'Ainda não há pedidos impressos neste período',
    emptyHistoryDesc: {
      p1: 'Os pedidos do separador ',
      b1: 'Pedidos Recebidos',
      p2: ' com recibo impresso passam automaticamente para este arquivo.',
    },
    viewDetailArrow: 'Ver Detalhes →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Sudah Dibayar',
    payStatusWaitingOnline: 'Menunggu Pembayaran',
    payStatusFailed: 'Falhou',
    unpaidPrintBlockedShort: 'Aguarde pagamento online antes de imprimir.',
    unpaidPrintBlockedDesc:
      'Este pedido online aguarda confirmação de pagamento antes de liberar a impressão.',
    verifyPaymentBtn: 'Confirmar Pago',
    verifyingPaymentBtn: 'Verificando...',
    simulateWebhookBtn: 'Simular Webhook Pago (Teste)',
    simulatingWebhookBtn: 'Simulando...',
    verifyPaymentOkMsg: (receiptNo) => `Pagamento do pedido ${receiptNo} confirmado.`,
    simulateWebhookOkMsg: (receiptNo) => `Simulação concluída para ${receiptNo}.`,
  },
  ms: {
    disconnectedMsg: 'Sambungan pencetak Bluetooth telah diputuskan.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Contoh Pelanggan',
    sampleProduct: 'Minyak Masak 1L',
    sampleTitle: 'Contoh Resit Kedai',
    printerTitle: 'Sambung Pencetak Juruwang',
    statusLabel: 'Status',
    connected: 'Disambungkan',
    notConnected: 'Belum Disambung',
    deviceLabel: 'Peranti',
    readyToPrint: (device) => `Sedia mencetak resit terus ke ${device}.`,
    btReadyDesc:
      'Sambungkan pencetak terma Bluetooth (58mm/80mm) melalui Web Bluetooth API, atau guna sandaran Cetak Pelayar / Simulasi Resit.',
    btUnsupportedDesc:
      'Pelayar/peranti ini belum menyokong Web Bluetooth terus. Apabila klik Cetak Resit, sistem membuka Pratonton & Cetak Pelayar / Simulasi Resit secara automatik.',
    previewReceiptBtn: 'Pratonton Format Resit',
    disconnectPrinterBtn: 'Putuskan Pencetak',
    connectingBtn: 'Menyambung...',
    connectPrinterBtn: 'Sambung Pencetak',
    previewModalTitle: 'Pratonton Format Resit Juruwang',
    previewModalDesc: 'Sandaran cetak pelayar / simulasi untuk peranti bukan Bluetooth',
    closePreviewAria: 'Tutup pratonton resit',
    testBrowserPrintBtn: 'Cetak Ujian Pelayar',
    closeBtn: 'Tutup',
    reviewOrderSub: 'Semak Pesanan Masuk',
    historyDetailSub: 'Butiran Sejarah Pesanan',
    defaultCustomer: 'Pelanggan Kedai',
    closeDetailAria: 'Tutup butiran pesanan',
    customerNameLabel: 'Nama Pelanggan',
    phoneLabel: 'No. Telefon',
    paymentStatusLabel: 'Status Bayaran',
    orderTimeLabel: 'Masa Pesanan Masuk (24 Jam)',
    printedAtLabel: 'Dicetak',
    itemDetailsTitle: (count) => `Butiran Barangan (${count} item)`,
    subtotalLabel: 'Jumlah Kecil Barang',
    serviceFeeLabel: 'Caj Perkhidmatan Aplikasi',
    totalTransactionLabel: 'Jumlah Transaksi',
    processingBtn: 'Memproses...',
    printReceiptBtn: 'Cetak Resit',
    printingBtn: 'Mencetak...',
    fallbackTitle: 'Pratonton & Cetak Resit Sandaran',
    fallbackOrderPrefix: 'Pesanan',
    closeFallbackAria: 'Tutup modal cetak sandaran',
    fallbackInstruction: (customer) => ({
      before: 'Pilih salah satu kaedah cetak di bawah untuk melengkapkan pesanan ',
      middle: `${customer} dan memindahkannya ke `,
      after: ':',
    }),
    historyTitleWord: 'Sejarah Pesanan',
    printViaBrowserBtn: 'Cetak melalui Pelayar',
    confirmSimBtn: 'Sahkan Simulasi Resit',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} Pesanan ${receiptNo} dipindahkan ke Sejarah Pesanan.`,
    prepPrintErr: 'Terdapat masalah semasa menyediakan cetakan resit.',
    browserPrintedMsg: (receiptNo) =>
      `Resit ${receiptNo} dicetak melalui pelayar dan dipindahkan ke Sejarah Pesanan.`,
    simConfirmedMsg: (receiptNo) =>
      `Pesanan ${receiptNo} disahkan (Simulasi Resit) dan dipindahkan ke Sejarah Pesanan.`,
    incomingOrdersHeader: (storeName) => `Pesanan Masuk · ${storeName}`,
    incomingDesc: {
      p1: 'Senarai pesanan aktif daripada pelanggan kedai ini. Selepas cetak resit selesai, pesanan automatik berpindah ke ',
      b1: 'Sejarah Pesanan',
      p2: '.',
    },
    refreshBtn: (count) => `Muat Semula (${count})`,
    loadingIncoming: 'Memuatkan senarai pesanan masuk...',
    emptyIncomingTitle: 'Belum ada pesanan masuk buat masa ini',
    emptyIncomingDesc: {
      p1: 'Apabila pelanggan menghantar pesanan melalui butang ',
      b1: 'Hantar Pesanan',
      p2: ', pesanan akan terus dipaparkan di sini secara automatik.',
    },
    itemsUnit: 'barang',
    reviewOrderBtn: 'Semak Pesanan',
    loadHistoryErr: 'Gagal memuatkan arkib sejarah pesanan.',
    periodDaily: 'Harian',
    periodWeekly: 'Mingguan',
    periodMonthly: 'Bulanan',
    historyHeader: (storeName) => `Sejarah Pesanan · ${storeName}`,
    historySubtitle:
      'Arkib dalaman pesanan yang sudah dicetak resitnya. Klik mana-mana baris untuk melihat butiran item dan masa 24 jam penuh.',
    refreshHistoryAria: 'Muat semula sejarah pesanan',
    refreshShortBtn: 'Segarkan',
    orderCountLabel: (periodLabel) => `Jumlah Pesanan (${periodLabel})`,
    totalTxValueLabel: 'Jumlah Nilai Transaksi',
    loadingHistory: 'Memuatkan sejarah pesanan...',
    emptyHistoryTitle: 'Belum ada pesanan selesai cetak pada tempoh ini',
    emptyHistoryDesc: {
      p1: 'Pesanan dari tab ',
      b1: 'Pesanan Masuk',
      p2: ' yang sudah selesai dicetak resitnya akan automatik masuk ke arkib ini.',
    },
    viewDetailArrow: 'Lihat Butiran →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Sudah Dibayar',
    payStatusWaitingOnline: 'Menunggu Bayaran',
    payStatusFailed: 'Gagal',
    unpaidPrintBlockedShort: 'Tunggu bayaran dalam talian selesai sebelum cetak resit.',
    unpaidPrintBlockedDesc:
      'Pesanan dalam talian ini masih menunggu pembayaran. Cetak resit aktif selepas bayaran disahkan.',
    verifyPaymentBtn: 'Sahkan Sudah Dibayar',
    verifyingPaymentBtn: 'Mengesahkan...',
    simulateWebhookBtn: 'Simulasi Webhook Lunas (Ujian)',
    simulatingWebhookBtn: 'Menjalankan...',
    verifyPaymentOkMsg: (receiptNo) => `Bayaran pesanan ${receiptNo} disahkan.`,
    simulateWebhookOkMsg: (receiptNo) => `Simulasi webhook berjaya untuk pesanan ${receiptNo}.`,
  },
};

/**
 * Customer Privacy Status Helper:
 * Displays ONLY simple payment state: 'Cash' or 'Sudah Dibayar' (plus pending online lock state when unpaid).
 */
function getOrderPaymentMeta(
  order: SalesOrderRecord,
  copy: (typeof ORDERS_COPY)['id']
): {
  statusText: string;
  badgeClass: string;
  isOnlineUnpaid: boolean;
  isOnlinePending: boolean;
} {
  const method = order.paymentMethod || 'cash';
  const status =
    order.paymentStatus || (method === 'cash' ? 'waiting_cash' : 'pending_online');

  if (status === 'paid') {
    return {
      statusText: copy.payStatusPaid,
      badgeClass: 'bg-[#ECFDF5] text-emerald-800 border-emerald-300',
      isOnlineUnpaid: false,
      isOnlinePending: false,
    };
  }

  if (method === 'cash') {
    return {
      statusText: copy.payStatusCash,
      badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
      isOnlineUnpaid: false,
      isOnlinePending: false,
    };
  }

  if (status === 'expired' || status === 'failed') {
    return {
      statusText: copy.payStatusFailed,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      isOnlineUnpaid: true,
      isOnlinePending: false,
    };
  }

  return {
    statusText: copy.payStatusWaitingOnline,
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    isOnlineUnpaid: true,
    isOnlinePending: true,
  };
}

function getOrderPrepMeta(order: SalesOrderRecord): {
  label: string;
  textClass: string;
  badgeClass: string;
  emptyCount: number;
  sprinterLabel: string;
} {
  const emptyCount = order.items.filter((it) => it.prepStatus === 'empty').length;
  const sprinterName = (order.assignedSprinterName || '').trim();
  if (order.status === 'ready_for_pickup') {
    return {
      label: sprinterName
        ? `Siap Diambil Kasir · ${sprinterName}`
        : 'Siap Diambil Kasir (Jalur Prioritas)',
      textClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      emptyCount,
      sprinterLabel: sprinterName || 'Sprinter Toko',
    };
  }
  if (order.status === 'preparing') {
    return {
      label: `Sedang disiapkan oleh ${sprinterName || 'Sprinter Toko'}`,
      textClass: 'text-[#0369A1]',
      badgeClass: 'bg-sky-50 text-[#0369A1] border-sky-200',
      emptyCount,
      sprinterLabel: sprinterName || 'Sprinter Toko',
    };
  }
  if (order.status === 'printed') {
    return {
      label: sprinterName ? `Selesai · Disiapkan ${sprinterName}` : 'Selesai Dicetak Kasir',
      textClass: 'text-slate-600',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      emptyCount,
      sprinterLabel: sprinterName || '-',
    };
  }
  return {
    label: 'Menunggu Sprinter mengambil pesanan',
    textClass: 'text-amber-700',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    emptyCount,
    sprinterLabel: 'Belum diambil',
  };
}

interface ConnectPrinterBarProps {
  onNotice?: (notice: NoticePayload) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerHiddenIframePrint(lines: string[], title: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');

    const htmlContent = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { margin: 8mm; }
  body { font-family: 'Courier New', Courier, monospace; font-size: 12px; line-height: 1.45; color: #0f172a; margin: 0; padding: 12px; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body><pre>${escapeHtml(lines.join('\n'))}</pre></body>
</html>`;

    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return false;
    }
    doc.open();
    doc.write(htmlContent);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Ignore if host iframe restricts native print dialog
      }
      setTimeout(() => {
        iframe.remove();
      }, 1200);
    }, 120);
    return true;
  } catch {
    return false;
  }
}

export const ConnectPrinterBar: React.FC<ConnectPrinterBarProps> = ({ onNotice }) => {
  const { language, tr } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  const [printerStatus, setPrinterStatus] = useState<BluetoothPrinterStatus>(() =>
    getCachedPrinterStatus()
  );
  const [connecting, setConnecting] = useState(false);
  const [previewSampleOpen, setPreviewSampleOpen] = useState(false);

  useEffect(() => {
    return subscribePrinterStatus((next) => {
      setPrinterStatus(next);
    });
  }, []);

  const handleConnectClick = async () => {
    setConnecting(true);
    try {
      const res = await connectBluetoothPrinter();
      setPrinterStatus(res.status);
      onNotice?.({
        type: res.ok ? 'ok' : res.mode === 'cancelled' ? 'ok' : 'err',
        text: tr(res.message),
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectClick = () => {
    const next = disconnectBluetoothPrinter();
    setPrinterStatus(next);
    onNotice?.({
      type: 'ok',
      text: copy.disconnectedMsg,
    });
  };

  const sampleLines = buildReceiptTextLines({
    receiptNumber: 'DLN-SAMPLE-001',
    storeName: copy.sampleStoreName,
    customerName: copy.sampleCustomer,
    createdAt: new Date(),
    items: [
      {
        productId: 1,
        productName: copy.sampleProduct,
        brand: 'Bimoli',
        variant: 'Klasik',
        categorySlug: 'contoh-kategori',
        quantity: 1,
        unitPrice: 22000,
        lineTotal: 22000,
      },
    ],
    subtotalAmount: 22000,
    serviceFee: 5000,
    priorityFee: 5000,
    totalAmount: 27000,
  });

  return (
    <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 shadow-[0_14px_34px_rgba(148,163,184,0.16)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              printerStatus.connected
                ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-700'
                : 'bg-[#E0F2FE] border-sky-200 text-[#0284C7]'
            }`}
          >
            {printerStatus.connected ? (
              <BluetoothConnected className="w-5 h-5" />
            ) : (
              <Bluetooth className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                {copy.printerTitle}
              </h2>
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span
                className={`text-xs font-bold ${
                  printerStatus.connected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {copy.statusLabel}: {printerStatus.connected ? copy.connected : copy.notConnected}
              </span>
              {printerStatus.connected && printerStatus.deviceName && (
                <>
                  <span className="text-xs text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-semibold text-[#0369A1] break-words">
                    {copy.deviceLabel}: {printerStatus.deviceName}
                  </span>
                </>
              )}
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">
              {printerStatus.supported
                ? printerStatus.connected
                  ? copy.readyToPrint(printerStatus.deviceName || 'Printer Bluetooth')
                  : copy.btReadyDesc
                : copy.btUnsupportedDesc}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!printerStatus.supported && (
            <button
              type="button"
              onClick={() => setPreviewSampleOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <Printer className="w-4 h-4 text-[#0284C7]" />
              {copy.previewReceiptBtn}
            </button>
          )}

          {printerStatus.connected ? (
            <button
              type="button"
              onClick={handleDisconnectClick}
              className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <X className="w-4 h-4" />
              {copy.disconnectPrinterBtn}
            </button>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnectClick}
              className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(125,211,252,0.32)] disabled:opacity-60 btn-pastel-spring"
            >
              {connecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
              {connecting ? copy.connectingBtn : copy.connectPrinterBtn}
            </button>
          )}
        </div>
      </div>

      {previewSampleOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewSampleOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-5 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                  {copy.previewModalTitle}
                </h3>
                <p className="text-xs text-[#475569]">{copy.previewModalDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSampleOpen(false)}
                aria-label={copy.closePreviewAria}
                className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <pre className="bg-[#F8FAFC] border border-sky-100 rounded-2xl p-3.5 sm:p-4 text-[11px] sm:text-xs font-mono text-[#1E293B] whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
                {sampleLines.join('\n')}
              </pre>
              <div className="flex flex-wrap gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => triggerHiddenIframePrint(sampleLines, copy.sampleTitle)}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                >
                  <Printer className="w-4 h-4" />
                  {copy.testBrowserPrintBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSampleOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] text-xs font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.closeBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

interface OrderDetailModalProps {
  order: SalesOrderRecord | null;
  storeName: string;
  mode: 'incoming' | 'history';
  printing?: boolean;
  verifyingPayment?: boolean;
  simulatingWebhook?: boolean;
  canVerifyOnlinePayment?: boolean;
  onClose: () => void;
  onPrintOrder?: (order: SalesOrderRecord) => void;
  onVerifyOnlinePayment?: (order: SalesOrderRecord) => void;
  onSimulateWebhookPayment?: (order: SalesOrderRecord) => void;
}

const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  storeName,
  mode,
  printing = false,
  verifyingPayment = false,
  simulatingWebhook = false,
  canVerifyOnlinePayment = false,
  onClose,
  onPrintOrder,
  onVerifyOnlinePayment,
  onSimulateWebhookPayment,
}) => {
  const { language } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  if (!order) return null;

  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const payMeta = getOrderPaymentMeta(order, copy);
  const prepMeta = getOrderPrepMeta(order);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 border-b border-sky-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0369A1]">
              {mode === 'incoming' ? copy.reviewOrderSub : copy.historyDetailSub} · {storeName}
            </p>
            <h3 className="font-display text-lg font-extrabold text-[#1E293B] leading-snug break-words">
              {order.customerName || copy.defaultCustomer} ({order.receiptNumber})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeDetailAria}
            className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Customer Privacy: Display ONLY Nama Konsumen, No. HP, Status Pembayaran, and timestamps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F0F9FF] border border-sky-200 rounded-2xl p-4 text-xs sm:text-sm">
            <div className="space-y-1.5">
              <p className="text-[#475569] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#0284C7]" />
                {copy.customerNameLabel}
              </p>
              <p className="font-bold text-[#1E293B]">
                {order.customerName || copy.defaultCustomer}
              </p>
              <p className="text-xs text-[#475569] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{copy.phoneLabel}:</span>
                <span className="font-mono font-semibold text-[#1E293B]">
                  {order.whatsappNumber || '-'}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[#475569] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                {copy.orderTimeLabel}
              </p>
              <p className="font-mono font-bold text-[#0369A1] tabular-nums">
                {format24HourDateTime(order.createdAt)}
              </p>
              {order.status === 'printed' && (
                <p className="text-xs text-emerald-700 font-semibold tabular-nums">
                  {copy.printedAtLabel}: {format24HourDateTime(order.printedAt || order.createdAt)}
                  {order.printerName ? ` · ${order.printerName}` : ''}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 pt-2.5 border-t border-sky-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#475569]">
                {copy.paymentStatusLabel}
              </span>
              <span
                className={`text-xs font-extrabold px-3 py-1 rounded-full border ${payMeta.badgeClass}`}
              >
                {payMeta.statusText}
              </span>
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-sky-200/70 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#475569]">
                Status Penyiapan Sprinter
              </span>
              <span className={`text-xs font-extrabold ${prepMeta.textClass}`}>
                {prepMeta.label}
                {prepMeta.emptyCount > 0 ? ` · ${prepMeta.emptyCount} barang kosong` : ''}
              </span>
            </div>
          </div>

          {/* Rincian Item */}
          <div className="space-y-2.5">
            <h4 className="font-display text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#0284C7]" />
              {copy.itemDetailsTitle(totalItems)}
            </h4>

            <div className="rounded-2xl border border-sky-100 divide-y divide-sky-100 overflow-hidden">
              {order.items.map((item, idx) => {
                const isEmpty = item.prepStatus === 'empty';
                const isReady = item.prepStatus === 'ready';
                const origTotal = item.originalLineTotal ?? item.unitPrice * item.quantity;
                return (
                  <div
                    key={`${item.productId}-${idx}`}
                    className={`p-3.5 flex items-center justify-between gap-3 ${
                      isEmpty ? 'bg-rose-50/90' : isReady ? 'bg-emerald-50/45' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-[#0284C7]">{item.brand}</p>
                        {isEmpty && (
                          <span className="text-[11px] font-black text-rose-700">
                            · Barang Kosong
                          </span>
                        )}
                        {isReady && (
                          <span className="text-[11px] font-bold text-emerald-700">
                            · Tersedia
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-sm font-bold leading-snug break-words ${
                          isEmpty ? 'text-rose-800 line-through' : 'text-[#1E293B]'
                        }`}
                      >
                        {item.productName}
                        {item.variant ? ` (${item.variant})` : ''}
                      </p>
                      <p className="text-xs text-[#475569] font-mono tabular-nums mt-0.5">
                        {item.quantity} x {formatRupiah(item.unitPrice)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {isEmpty && origTotal > 0 && (
                        <p className="font-mono text-[11px] text-rose-400 line-through tabular-nums">
                          {formatRupiah(origTotal)}
                        </p>
                      )}
                      <p
                        className={`font-mono text-sm font-extrabold tabular-nums ${
                          isEmpty ? 'text-rose-700' : 'text-[#0369A1]'
                        }`}
                      >
                        {formatRupiah(isEmpty ? 0 : item.lineTotal)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ringkasan Biaya */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-sky-100 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between text-[#475569]">
              <span>{copy.subtotalLabel}</span>
              <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
                {formatRupiah(order.subtotalAmount)}
              </span>
            </div>
            {(order.serviceFee ?? order.priorityFee ?? 0) > 0 && (
              <div className="flex items-center justify-between text-[#475569]">
                <span>{copy.serviceFeeLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
                  {formatRupiah(Number(order.serviceFee ?? order.priorityFee ?? 0))}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-sky-100 flex items-center justify-between">
              <span className="font-bold text-[#1E293B]">{copy.totalTransactionLabel}</span>
              <span className="font-mono text-lg font-extrabold text-[#0369A1] tabular-nums">
                {formatRupiah(order.totalAmount)}
              </span>
            </div>
          </div>

          {mode === 'incoming' && payMeta.isOnlineUnpaid && (
            <div className="rounded-2xl bg-orange-50 border border-orange-200 p-3.5 text-xs sm:text-sm text-orange-900 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed">{copy.unpaidPrintBlockedDesc}</p>
              </div>
              {payMeta.isOnlinePending && canVerifyOnlinePayment && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onVerifyOnlinePayment && (
                    <button
                      type="button"
                      disabled={verifyingPayment || simulatingWebhook}
                      onClick={() => onVerifyOnlinePayment(order)}
                      className="min-h-[40px] px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      {verifyingPayment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      {verifyingPayment ? copy.verifyingPaymentBtn : copy.verifyPaymentBtn}
                    </button>
                  )}
                  {!import.meta.env.PROD && onSimulateWebhookPayment && (
                    <button
                      type="button"
                      disabled={verifyingPayment || simulatingWebhook}
                      onClick={() => onSimulateWebhookPayment(order)}
                      className="min-h-[40px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-300 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {simulatingWebhook ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {simulatingWebhook ? copy.simulatingWebhookBtn : copy.simulateWebhookBtn}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
            >
              {copy.closeBtn}
            </button>
            {mode === 'incoming' && onPrintOrder && (
              <button
                type="button"
                disabled={printing || payMeta.isOnlineUnpaid}
                onClick={() => onPrintOrder(order)}
                className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
              >
                {printing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : payMeta.isOnlineUnpaid ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                {printing ? copy.processingBtn : copy.printReceiptBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FallbackReceiptModalProps {
  order: SalesOrderRecord | null;
  storeName: string;
  reasonMessage: string;
  receiptLines: string[];
  completing: boolean;
  onClose: () => void;
  onConfirmBrowserPrint: () => void;
  onConfirmSimulation: () => void;
}

const FallbackReceiptModal: React.FC<FallbackReceiptModalProps> = ({
  order,
  storeName,
  reasonMessage,
  receiptLines,
  completing,
  onClose,
  onConfirmBrowserPrint,
  onConfirmSimulation,
}) => {
  const { language, tr } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  if (!order) return null;

  const instr = copy.fallbackInstruction(order.customerName);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !completing) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-5 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              {copy.fallbackTitle}
            </h3>
            <p className="text-xs text-[#475569] leading-snug break-words">
              {storeName} · {copy.fallbackOrderPrefix} {order.receiptNumber}
            </p>
          </div>
          <button
            type="button"
            disabled={completing}
            onClick={onClose}
            aria-label={copy.closeFallbackAria}
            className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3.5 text-xs text-[#92400E] leading-relaxed">
            {tr(reasonMessage)}
          </div>

          <pre className="bg-[#F8FAFC] border border-sky-100 rounded-2xl p-3.5 sm:p-4 text-[11px] sm:text-xs font-mono text-[#1E293B] whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
            {receiptLines.join('\n')}
          </pre>

          <p className="text-xs text-[#475569]">
            {instr.before}
            <strong className="text-[#1E293B]">{order.customerName}</strong>
            {instr.middle.replace(order.customerName, '')}
            <strong className="text-[#1E293B]">{copy.historyTitleWord}</strong>
            {instr.after}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={completing}
              onClick={onConfirmBrowserPrint}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
            >
              {completing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              {copy.printViaBrowserBtn}
            </button>
            <button
              type="button"
              disabled={completing}
              onClick={onConfirmSimulation}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 btn-pastel-spring"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              {copy.confirmSimBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StaffIncomingOrdersViewProps {
  store: StorePublicInfo;
  orders: SalesOrderRecord[];
  loading: boolean;
  mode?: 'regular' | 'priority';
  onRefresh: () => void;
  onOrderPaymentUpdated?: (updatedOrder: SalesOrderRecord, noticeText: string) => void;
  onOrderPrinted: (printedOrder: SalesOrderRecord, noticeText: string) => void;
  onNotice?: (notice: NoticePayload) => void;
  staffToken?: string | null;
  focusReceiptNumber?: string | null;
  onFocusReceiptConsumed?: () => void;
}

export const StaffIncomingOrdersView: React.FC<StaffIncomingOrdersViewProps> = ({
  store,
  orders,
  loading,
  mode = 'regular',
  onRefresh,
  onOrderPaymentUpdated,
  onOrderPrinted,
  onNotice,
  staffToken,
  focusReceiptNumber,
  onFocusReceiptConsumed,
}) => {
  const { language, tr } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  const [reviewOrder, setReviewOrder] = useState<SalesOrderRecord | null>(null);
  const [printingReceipt, setPrintingReceipt] = useState<string | null>(null);
  const [verifyingReceipt, setVerifyingReceipt] = useState<string | null>(null);
  const [simulatingReceipt, setSimulatingReceipt] = useState<string | null>(null);
  const [fallbackState, setFallbackState] = useState<{
    order: SalesOrderRecord;
    reasonMessage: string;
    receiptLines: string[];
  } | null>(null);
  const [completingFallback, setCompletingFallback] = useState(false);

  useEffect(() => {
    if (!focusReceiptNumber || orders.length === 0) return;
    const match = orders.find((o) => o.receiptNumber === focusReceiptNumber);
    if (match) {
      setReviewOrder(match);
      onFocusReceiptConsumed?.();
    }
  }, [focusReceiptNumber, onFocusReceiptConsumed, orders]);

  const finalizeOrderPrinted = async (
    order: SalesOrderRecord,
    printerName: string,
    successText: string
  ) => {
    const updated = await dataRepository.markOrderAsPrinted(store.id, order.receiptNumber, {
      printerName,
      staffToken: staffToken || undefined,
      orderFallback: order,
    });
    const finalRecord: SalesOrderRecord = updated || {
      ...order,
      storeId: store.id,
      store_id: store.id,
      status: 'printed',
      printedAt: new Date().toISOString(),
      printerName,
    };
    setReviewOrder((prev) => (prev?.receiptNumber === order.receiptNumber ? null : prev));
    setFallbackState(null);
    onOrderPrinted(finalRecord, successText);
  };

  const handleVerifyOnlinePayment = async (order: SalesOrderRecord) => {
    if (!staffToken || verifyingReceipt || simulatingReceipt) return;
    setVerifyingReceipt(order.receiptNumber);
    try {
      const res = await dataRepository.verifyStaffOrderPayment(
        store.id,
        order.receiptNumber,
        staffToken
      );
      const updatedOrder: SalesOrderRecord = res.order || {
        ...order,
        paymentStatus: 'paid',
        paidAt: new Date().toISOString(),
        paymentVerifiedSource: 'staff_manual_reconcile',
      };
      setReviewOrder((prev) =>
        prev?.receiptNumber === order.receiptNumber ? updatedOrder : prev
      );
      onOrderPaymentUpdated?.(updatedOrder, copy.verifyPaymentOkMsg(order.receiptNumber));
    } catch (err: any) {
      onNotice?.({
        type: 'err',
        text: tr(err?.message || copy.prepPrintErr),
      });
    } finally {
      setVerifyingReceipt(null);
    }
  };

  const handleSimulateWebhookPayment = async (order: SalesOrderRecord) => {
    if (!staffToken || verifyingReceipt || simulatingReceipt) return;
    setSimulatingReceipt(order.receiptNumber);
    try {
      const res = await dataRepository.simulatePaymentWebhookForStaff(
        store.id,
        order.receiptNumber,
        staffToken
      );
      const updatedOrder: SalesOrderRecord = res.order || {
        ...order,
        paymentStatus: 'paid',
        paidAt: new Date().toISOString(),
        paymentVerifiedSource: 'webhook_sandbox_test',
      };
      setReviewOrder((prev) =>
        prev?.receiptNumber === order.receiptNumber ? updatedOrder : prev
      );
      onOrderPaymentUpdated?.(updatedOrder, copy.simulateWebhookOkMsg(order.receiptNumber));
    } catch (err: any) {
      onNotice?.({
        type: 'err',
        text: tr(err?.message || copy.prepPrintErr),
      });
    } finally {
      setSimulatingReceipt(null);
    }
  };

  const handlePrintOrderClick = async (order: SalesOrderRecord) => {
    const payMeta = getOrderPaymentMeta(order, copy);
    if (payMeta.isOnlineUnpaid) {
      onNotice?.({
        type: 'err',
        text: copy.unpaidPrintBlockedShort,
      });
      return;
    }
    setPrintingReceipt(order.receiptNumber);
    try {
      const payload = salesOrderToReceiptPayload(order, store.name);
      const printRes = await connectAndPrintBluetoothReceipt(payload);

      if (printRes.ok && printRes.mode === 'bluetooth') {
        await finalizeOrderPrinted(
          order,
          printRes.deviceName || 'Printer Bluetooth',
          copy.movedToHistoryMsg(tr(printRes.message), order.receiptNumber)
        );
        return;
      }

      setFallbackState({
        order,
        reasonMessage: printRes.message,
        receiptLines: printRes.receiptLines,
      });
    } catch (err: any) {
      onNotice?.({
        type: 'err',
        text: tr(err?.message || copy.prepPrintErr),
      });
    } finally {
      setPrintingReceipt(null);
    }
  };

  const handleFallbackBrowserPrint = async () => {
    if (!fallbackState) return;
    setCompletingFallback(true);
    try {
      triggerHiddenIframePrint(
        fallbackState.receiptLines,
        `Struk ${fallbackState.order.receiptNumber}`
      );
      await finalizeOrderPrinted(
        fallbackState.order,
        'Cetak Browser',
        copy.browserPrintedMsg(fallbackState.order.receiptNumber)
      );
    } finally {
      setCompletingFallback(false);
    }
  };

  const handleFallbackSimulationConfirm = async () => {
    if (!fallbackState) return;
    setCompletingFallback(true);
    try {
      await finalizeOrderPrinted(
        fallbackState.order,
        'Simulasi Struk Digital',
        copy.simConfirmedMsg(fallbackState.order.receiptNumber)
      );
    } finally {
      setCompletingFallback(false);
    }
  };

  const isPriorityView = mode === 'priority';

  return (
    <section
      className={`relative rounded-3xl border p-5 sm:p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)] ${
        isPriorityView ? 'bg-[#FFFDF5] border-[#FDE68A]' : 'bg-white/95 border-sky-200'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              isPriorityView
                ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#E0F2FE] border-sky-200 text-[#0284C7]'
            }`}
          >
            {isPriorityView ? <Sparkles className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {copy.incomingOrdersHeader(store.name)}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              {copy.incomingDesc.p1}
              <strong>{copy.incomingDesc.b1}</strong>
              {copy.incomingDesc.p2}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto disabled:opacity-60 btn-pastel-spring"
        >
          <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} />
          {copy.refreshBtn(orders.length)}
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
          <p className="text-sm text-[#475569]">{copy.loadingIncoming}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Package className="w-10 h-10 text-[#38BDF8] mx-auto" />
          <p className="font-display font-bold text-[#1E293B] text-base">
            {copy.emptyIncomingTitle}
          </p>
          <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
            {copy.emptyIncomingDesc.p1}
            <strong>{copy.emptyIncomingDesc.b1}</strong>
            {copy.emptyIncomingDesc.p2}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, it) => sum + it.quantity, 0);
            const isPrintingThis = printingReceipt === order.receiptNumber;
            const payMeta = getOrderPaymentMeta(order, copy);
            const prepMeta = getOrderPrepMeta(order);
            const feeAmount = Number(order.serviceFee ?? order.priorityFee ?? 0);
            const itemPreviewText =
              order.items.length > 0
                ? `${order.items
                    .slice(0, 3)
                    .map((it) =>
                      it.prepStatus === 'empty'
                        ? `${it.productName} (KOSONG)`
                        : `${it.productName}${it.quantity > 1 ? ` (${it.quantity}x)` : ''}`
                    )
                    .join(', ')}${order.items.length > 3 ? `, +${order.items.length - 3} item` : ''}`
                : `${itemCount} ${copy.itemsUnit}`;
            return (
              <article
                key={order.receiptNumber}
                className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-xs space-y-3 ${
                  order.status === 'ready_for_pickup' ? 'border-emerald-300' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                    <span className="font-display font-extrabold text-[#1E293B]">
                      Order #{order.receiptNumber}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {format24HourTime(order.createdAt)} WIB
                    </span>
                  </div>

                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 ${payMeta.badgeClass}`}
                  >
                    {payMeta.statusText}
                  </span>
                </div>

                {/* Privacy: Show ONLY Nama Konsumen, No. HP, Sprinter status, item summary, and Payment Status */}
                <div className="space-y-1.5 text-xs sm:text-sm text-[#334155]">
                  <p className="flex items-center gap-2 font-semibold text-[#1E293B]">
                    <User className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="break-words">
                      {order.customerName || copy.defaultCustomer} ({order.whatsappNumber || '-'})
                    </span>
                  </p>
                  <p className={`text-xs font-extrabold ${prepMeta.textClass}`}>
                    {prepMeta.label}
                    {prepMeta.emptyCount > 0
                      ? ` · ${prepMeta.emptyCount} barang kosong (Rp 0)`
                      : ''}
                  </p>
                  <p className="flex items-start gap-2 text-slate-600">
                    <ShoppingBag className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span className="leading-snug break-words">{itemPreviewText}</span>
                  </p>
                  <p className="flex items-center gap-2 font-bold text-[#1E293B]">
                    <Package className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="font-mono tabular-nums">
                      {formatRupiah(order.totalAmount)} ({payMeta.statusText})
                    </span>
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                  <p className="text-xs text-slate-600 font-medium tabular-nums">
                    Subtotal: {formatRupiah(order.subtotalAmount)}
                    {feeAmount > 0 ? ` + Biaya Layanan: ${formatRupiah(feeAmount)}` : ''} →{' '}
                    <strong className="text-[#1E293B]">
                      Total: {formatRupiah(order.totalAmount)}
                    </strong>
                  </p>

                  {payMeta.isOnlineUnpaid && (
                    <p className="text-xs font-semibold text-orange-700">
                      {copy.unpaidPrintBlockedShort}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setReviewOrder(order)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-[#0284C7]" />
                      <span>{copy.reviewOrderBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isPrintingThis || payMeta.isOnlineUnpaid}
                      title={payMeta.isOnlineUnpaid ? copy.unpaidPrintBlockedShort : undefined}
                      onClick={() => handlePrintOrderClick(order)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isPrintingThis ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : payMeta.isOnlineUnpaid ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Printer className="w-4 h-4" />
                      )}
                      <span>{isPrintingThis ? copy.printingBtn : copy.printReceiptBtn}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <OrderDetailModal
        order={reviewOrder}
        storeName={store.name}
        mode="incoming"
        printing={Boolean(reviewOrder && printingReceipt === reviewOrder.receiptNumber)}
        verifyingPayment={Boolean(reviewOrder && verifyingReceipt === reviewOrder.receiptNumber)}
        simulatingWebhook={Boolean(reviewOrder && simulatingReceipt === reviewOrder.receiptNumber)}
        canVerifyOnlinePayment={Boolean(
          staffToken && staffToken !== 'offline-staff' && staffToken !== 'offline-owner'
        )}
        onClose={() => setReviewOrder(null)}
        onPrintOrder={handlePrintOrderClick}
        onVerifyOnlinePayment={handleVerifyOnlinePayment}
        onSimulateWebhookPayment={handleSimulateWebhookPayment}
      />

      <FallbackReceiptModal
        order={fallbackState?.order || null}
        storeName={store.name}
        reasonMessage={fallbackState?.reasonMessage || ''}
        receiptLines={fallbackState?.receiptLines || []}
        completing={completingFallback}
        onClose={() => setFallbackState(null)}
        onConfirmBrowserPrint={handleFallbackBrowserPrint}
        onConfirmSimulation={handleFallbackSimulationConfirm}
      />
    </section>
  );
};

interface StaffOrderHistoryViewProps {
  store: StorePublicInfo;
  staffToken?: string | null;
  refreshSignal?: number;
  onNotice?: (notice: NoticePayload) => void;
}

export const StaffOrderHistoryView: React.FC<StaffOrderHistoryViewProps> = ({
  store,
  staffToken,
  refreshSignal = 0,
  onNotice,
}) => {
  const { language, tr } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  const periodOptions: Array<{ id: OrderHistoryPeriod; label: string }> = [
    { id: 'daily', label: copy.periodDaily },
    { id: 'weekly', label: copy.periodWeekly },
    { id: 'monthly', label: copy.periodMonthly },
  ];
  const [period, setPeriod] = useState<OrderHistoryPeriod>('daily');
  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [summary, setSummary] = useState<{ count: number; totalRevenue: number }>({
    count: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderRecord | null>(null);

  const loadHistory = useCallback(
    async (selectedPeriod: OrderHistoryPeriod) => {
      setLoading(true);
      try {
        const res = await dataRepository.listOrderHistory(store.id, {
          period: selectedPeriod,
          staffToken: staffToken || undefined,
        });
        setOrders(res.orders);
        setSummary(res.summary);
      } catch (err: any) {
        onNotice?.({
          type: 'err',
          text: tr(err?.message || copy.loadHistoryErr),
        });
      } finally {
        setLoading(false);
      }
    },
    [copy.loadHistoryErr, onNotice, staffToken, store.id, tr]
  );

  useEffect(() => {
    loadHistory(period);
  }, [loadHistory, period, refreshSignal]);

  const activePeriodLabel = periodOptions.find((p) => p.id === period)?.label || copy.periodDaily;

  return (
    <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {copy.historyHeader(store.name)}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">{copy.historySubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#F0F9FF] border border-sky-200 max-w-full">
            {periodOptions.map((item) => {
              const active = period === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap btn-pastel-spring ${
                    active
                      ? 'bg-[#7DD3FC] text-[#1E293B] shadow-xs'
                      : 'text-[#475569] hover:text-[#1E293B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loadHistory(period)}
            aria-label={copy.refreshHistoryAria}
            className="min-h-[44px] px-3.5 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 btn-pastel-spring"
          >
            <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} />
            {copy.refreshShortBtn}
          </button>
        </div>
      </div>

      {/* Ringkasan Periode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#475569]">
              {copy.orderCountLabel(activePeriodLabel)}
            </p>
            <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0369A1] tabular-nums mt-1">
              {summary.count}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-800/80">
              {copy.totalTxValueLabel}
            </p>
            <p className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums mt-1">
              {formatRupiah(summary.totalRevenue)}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
          <p className="text-sm text-[#475569]">{copy.loadingHistory}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <History className="w-10 h-10 text-[#38BDF8] mx-auto" />
          <p className="font-display font-bold text-[#1E293B] text-base">
            {copy.emptyHistoryTitle}
          </p>
          <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
            {copy.emptyHistoryDesc.p1}
            <strong>{copy.emptyHistoryDesc.b1}</strong>
            {copy.emptyHistoryDesc.p2}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-sky-200 divide-y divide-sky-100 overflow-hidden">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, it) => sum + it.quantity, 0);
            const displayTime = format24HourTime(order.printedAt || order.createdAt);
            const payMeta = getOrderPaymentMeta(order, copy);
            return (
              <button
                key={order.receiptNumber}
                type="button"
                onClick={() => setSelectedOrder(order)}
                className="w-full text-left px-4 sm:px-5 py-3.5 bg-white hover:bg-[#F0F9FF]/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono text-xs sm:text-sm font-extrabold text-[#0369A1] tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {displayTime}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-display text-sm sm:text-base font-bold text-[#1E293B] break-words">
                      {order.customerName || copy.defaultCustomer}
                    </span>
                    <span className="font-mono text-xs text-[#475569]">
                      {order.whatsappNumber || '-'}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${payMeta.badgeClass}`}
                    >
                      {payMeta.statusText}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                    <span className="font-mono">{order.receiptNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {itemCount} {copy.itemsUnit}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="font-mono text-sm sm:text-base font-extrabold text-[#0369A1] tabular-nums">
                    {formatRupiah(order.totalAmount)}
                  </span>
                  <span className="text-xs font-bold text-[#0284C7]">{copy.viewDetailArrow}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <OrderDetailModal
        order={selectedOrder}
        storeName={store.name}
        mode="history"
        onClose={() => setSelectedOrder(null)}
      />
    </section>
  );
};
