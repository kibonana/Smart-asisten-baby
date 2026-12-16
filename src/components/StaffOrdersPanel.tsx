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
import { toFriendlyErrorMessage } from '../services/apiClient';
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
import {
  cleanOrderPrefix,
  formatStoreDisplayOrderNumber,
  getOrderDisplayNumber,
} from '../utils/orderNumber';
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
    reprintReceiptBtn: string;
    reprintBrowserOkMsg: (receiptNo: string) => string;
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
    tabIncomingQueue: (count: number) => string;
    tabPreparingQueue: (count: number) => string;
    tabReadyPrintQueue: (count: number) => string;
    emptyPreparingTitle: string;
    emptyReadyPrintTitle: string;
    modalReceiptPreviewTitle: string;
    waitingSprinterBeforePrintNote: string;
    openDetailPrintBtn: string;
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
    reprintReceiptBtn: 'Cetak Ulang Struk',
    reprintBrowserOkMsg: (receiptNo) => `Struk ${receiptNo} dicetak ulang melalui browser.`,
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
    tabIncomingQueue: (count) => `Orderan Masuk (${count})`,
    tabPreparingQueue: (count) => `Orderan Disiapkan (${count})`,
    tabReadyPrintQueue: (count) => `Orderan Siap Cetak (${count})`,
    emptyPreparingTitle: 'Belum ada orderan yang sedang disiapkan Sprinter',
    emptyReadyPrintTitle: 'Belum ada orderan siap cetak saat ini',
    modalReceiptPreviewTitle: 'Preview Struk Konsumen',
    waitingSprinterBeforePrintNote: 'Menunggu Sprinter menyelesaikan checklist penyiapan sebelum struk dapat dicetak.',
    openDetailPrintBtn: 'Lihat Detail & Struk',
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
    reprintReceiptBtn: '重打小票',
    reprintBrowserOkMsg: (receiptNo) => `订单 ${receiptNo} 小票已通过浏览器重打。`,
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
    tabIncomingQueue: (count) => `新进订单 (${count})`,
    tabPreparingQueue: (count) => `备货中 (${count})`,
    tabReadyPrintQueue: (count) => `待打印 (${count})`,
    emptyPreparingTitle: '暂无拣货员正在备货的订单',
    emptyReadyPrintTitle: '暂无待打印小票的订单',
    modalReceiptPreviewTitle: '顾客小票预览',
    waitingSprinterBeforePrintNote: '需等待拣货员核对完成所有商品后才可打印小票。',
    openDetailPrintBtn: '查看详情与小票',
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
    reprintReceiptBtn: 'Reprint Receipt',
    reprintBrowserOkMsg: (receiptNo) => `Receipt ${receiptNo} reprinted via browser.`,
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
    tabIncomingQueue: (count) => `Incoming Orders (${count})`,
    tabPreparingQueue: (count) => `Being Prepared (${count})`,
    tabReadyPrintQueue: (count) => `Ready to Print (${count})`,
    emptyPreparingTitle: 'No orders currently being prepared by Sprinter',
    emptyReadyPrintTitle: 'No orders ready to print right now',
    modalReceiptPreviewTitle: 'Customer Receipt Preview',
    waitingSprinterBeforePrintNote: 'Waiting for Sprinter to complete preparation checklist before printing receipt.',
    openDetailPrintBtn: 'View Details & Receipt',
  },
  de: {
    disconnectedMsg: 'Bluetooth-Druckerverbindung getrennt.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Beispielkunde',
    sampleProduct: 'Speiseöl 1L',
    sampleTitle: 'Beispiel-Kassenbon',
    printerTitle: 'Kassendrucker verbinden',
    statusLabel: 'Status',
    connected: 'Verbunden',
    notConnected: 'Nicht verbunden',
    deviceLabel: 'Gerät',
    readyToPrint: (device) => `Bereit zum direkten Belegdruck auf ${device}.`,
    btReadyDesc:
      'Bluetooth-Thermodrucker (58mm/80mm) per Web Bluetooth API verbinden oder Browserdruck / Beleg-Simulation nutzen.',
    btUnsupportedDesc:
      'Dieser Browser/dieses Gerät unterstützt kein direktes Web Bluetooth. Beim Klick auf Beleg drucken öffnet sich automatisch die Browserdruck-Vorschau.',
    previewReceiptBtn: 'Belegformat-Vorschau',
    disconnectPrinterBtn: 'Drucker trennen',
    connectingBtn: 'Verbinde...',
    connectPrinterBtn: 'Drucker verbinden',
    previewModalTitle: 'Kassenbon-Formatvorschau',
    previewModalDesc: 'Browserdruck / Simulations-Fallback für Geräte ohne Bluetooth',
    closePreviewAria: 'Belegvorschau schließen',
    testBrowserPrintBtn: 'Browser-Testdruck',
    closeBtn: 'Schließen',
    reviewOrderSub: 'Eingegangene Bestellung prüfen',
    historyDetailSub: 'Details aus Bestellverlauf',
    defaultCustomer: 'Ladenkunde',
    closeDetailAria: 'Bestelldetails schließen',
    customerNameLabel: 'Kundenname',
    phoneLabel: 'Telefonnummer',
    paymentStatusLabel: 'Zahlungsstatus',
    orderTimeLabel: 'Bestelleingang (24 Std.)',
    printedAtLabel: 'Gedruckt',
    itemDetailsTitle: (count) => `Artikelübersicht (${count} Artikel)`,
    subtotalLabel: 'Artikel-Zwischensumme',
    serviceFeeLabel: 'App-Servicegebühr',
    totalTransactionLabel: 'Gesamtbetrag',
    processingBtn: 'Wird verarbeitet...',
    printReceiptBtn: 'Beleg drucken',
    reprintReceiptBtn: 'Beleg nachdrucken',
    reprintBrowserOkMsg: (receiptNo) => `Beleg ${receiptNo} über Browser nachgedruckt.`,
    printingBtn: 'Druckt...',
    fallbackTitle: 'Belegvorschau & Ersatzdruck',
    fallbackOrderPrefix: 'Bestellung',
    closeFallbackAria: 'Ersatzdruck-Fenster schließen',
    fallbackInstruction: (customer) => ({
      before: 'Wählen Sie unten eine Druckmethode, um die Bestellung von ',
      middle: `${customer} abzuschließen und in den `,
      after: ' zu verschieben:',
    }),
    historyTitleWord: 'Bestellverlauf',
    printViaBrowserBtn: 'Über Browser drucken',
    confirmSimBtn: 'Beleg-Simulation bestätigen',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} Bestellung ${receiptNo} in den Bestellverlauf verschoben.`,
    prepPrintErr: 'Beim Vorbereiten des Belegdrucks ist ein Problem aufgetreten.',
    browserPrintedMsg: (receiptNo) =>
      `Beleg ${receiptNo} über Browser gedruckt und in den Bestellverlauf verschoben.`,
    simConfirmedMsg: (receiptNo) =>
      `Bestellung ${receiptNo} bestätigt (Beleg-Simulation) und in den Bestellverlauf verschoben.`,
    incomingOrdersHeader: (storeName) => `Eingehende Bestellungen · ${storeName}`,
    incomingDesc: {
      p1: 'Aktive Kundenbestellungen dieses Geschäfts. Nach abgeschlossenem Belegdruck wechselt die Bestellung automatisch in den ',
      b1: 'Bestellverlauf',
      p2: '.',
    },
    refreshBtn: (count) => `Aktualisieren (${count})`,
    loadingIncoming: 'Lade eingehende Bestellungen...',
    emptyIncomingTitle: 'Aktuell keine eingehenden Bestellungen',
    emptyIncomingDesc: {
      p1: 'Sobald ein Kunde eine Bestellung über ',
      b1: 'Bestellung absenden',
      p2: ' abschickt, erscheint sie automatisch hier.',
    },
    itemsUnit: 'Artikel',
    reviewOrderBtn: 'Bestellung prüfen',
    loadHistoryErr: 'Bestellverlauf-Archiv konnte nicht geladen werden.',
    periodDaily: 'Täglich',
    periodWeekly: 'Wöchentlich',
    periodMonthly: 'Monatlich',
    historyHeader: (storeName) => `Bestellverlauf · ${storeName}`,
    historySubtitle:
      'Internes Archiv aller Bestellungen mit gedrucktem Beleg. Klicken Sie auf eine Zeile für Artikeldetails und 24-Stunden-Zeitstempel.',
    refreshHistoryAria: 'Bestellverlauf aktualisieren',
    refreshShortBtn: 'Aktualisieren',
    orderCountLabel: (periodLabel) => `Bestellungen gesamt (${periodLabel})`,
    totalTxValueLabel: 'Gesamt-Transaktionswert',
    loadingHistory: 'Lade Bestellverlauf...',
    emptyHistoryTitle: 'Noch keine gedruckten Bestellungen in diesem Zeitraum',
    emptyHistoryDesc: {
      p1: 'Bestellungen aus ',
      b1: 'Eingehende Bestellungen',
      p2: ', deren Beleg gedruckt wurde, erscheinen automatisch hier.',
    },
    viewDetailArrow: 'Details ansehen →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Bezahlt',
    payStatusWaitingOnline: 'Wartet auf Zahlung',
    payStatusFailed: 'Fehlgeschlagen',
    unpaidPrintBlockedShort: 'Bitte vor dem Drucken Online-Zahlung abwarten.',
    unpaidPrintBlockedDesc:
      'Diese Online-Bestellung wartet noch auf Zahlungsbestätigung, bevor der Beleg gedruckt werden kann.',
    verifyPaymentBtn: 'Als bezahlt bestätigen',
    verifyingPaymentBtn: 'Wird bestätigt...',
    simulateWebhookBtn: 'Bezahlt-Webhook simulieren (Test)',
    simulatingWebhookBtn: 'Simuliere...',
    verifyPaymentOkMsg: (receiptNo) =>
      `Zahlung für Bestellung ${receiptNo} bestätigt und bereit zum Verpacken.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `Test-Webhook BEZAHLT erfolgreich für Bestellung ${receiptNo}.`,
    tabIncomingQueue: (count) => `Eingehend (${count})`,
    tabPreparingQueue: (count) => `In Vorbereitung (${count})`,
    tabReadyPrintQueue: (count) => `Druckbereit (${count})`,
    emptyPreparingTitle: 'Aktuell wird keine Bestellung vom Sprinter vorbereitet',
    emptyReadyPrintTitle: 'Aktuell keine druckbereiten Bestellungen',
    modalReceiptPreviewTitle: 'Kundenbon-Vorschau',
    waitingSprinterBeforePrintNote: 'Wartet auf Abschluss der Sprinter-Checkliste vor dem Bondruck.',
    openDetailPrintBtn: 'Details & Bon ansehen',
  },
  vi: {
    disconnectedMsg: 'Đã ngắt kết nối máy in Bluetooth.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Khách hàng mẫu',
    sampleProduct: 'Dầu ăn 1L',
    sampleTitle: 'Mẫu hóa đơn cửa hàng',
    printerTitle: 'Kết nối máy in thu ngân',
    statusLabel: 'Trạng thái',
    connected: 'Đã kết nối',
    notConnected: 'Chưa kết nối',
    deviceLabel: 'Thiết bị',
    readyToPrint: (device) => `Sẵn sàng in hóa đơn trực tiếp tới ${device}.`,
    btReadyDesc:
      'Kết nối máy in nhiệt Bluetooth (58mm/80mm) qua Web Bluetooth API hoặc dùng In trình duyệt / Mô phỏng hóa đơn.',
    btUnsupportedDesc:
      'Trình duyệt/thiết bị này chưa hỗ trợ Web Bluetooth trực tiếp. Khi nhấn In hóa đơn, hệ thống tự mở Xem trước & In trình duyệt.',
    previewReceiptBtn: 'Xem mẫu hóa đơn',
    disconnectPrinterBtn: 'Ngắt máy in',
    connectingBtn: 'Đang kết nối...',
    connectPrinterBtn: 'Kết nối máy in',
    previewModalTitle: 'Xem trước mẫu hóa đơn thu ngân',
    previewModalDesc: 'Phương án in trình duyệt / mô phỏng cho thiết bị không có Bluetooth',
    closePreviewAria: 'Đóng xem trước hóa đơn',
    testBrowserPrintBtn: 'In thử qua trình duyệt',
    closeBtn: 'Đóng',
    reviewOrderSub: 'Kiểm tra đơn hàng mới',
    historyDetailSub: 'Chi tiết lịch sử đơn hàng',
    defaultCustomer: 'Khách cửa hàng',
    closeDetailAria: 'Đóng chi tiết đơn',
    customerNameLabel: 'Tên khách hàng',
    phoneLabel: 'Số điện thoại',
    paymentStatusLabel: 'Trạng thái thanh toán',
    orderTimeLabel: 'Thời gian nhận đơn (24 giờ)',
    printedAtLabel: 'Đã in lúc',
    itemDetailsTitle: (count) => `Chi tiết mặt hàng (${count} món)`,
    subtotalLabel: 'Tạm tính hàng hóa',
    serviceFeeLabel: 'Phí dịch vụ ứng dụng',
    totalTransactionLabel: 'Tổng giao dịch',
    processingBtn: 'Đang xử lý...',
    printReceiptBtn: 'In hóa đơn',
    reprintReceiptBtn: 'In lại hóa đơn',
    reprintBrowserOkMsg: (receiptNo) => `Đã in lại hóa đơn ${receiptNo} qua trình duyệt.`,
    printingBtn: 'Đang in...',
    fallbackTitle: 'Xem trước & In hóa đơn dự phòng',
    fallbackOrderPrefix: 'Đơn',
    closeFallbackAria: 'Đóng hộp thoại in dự phòng',
    fallbackInstruction: (customer) => ({
      before: 'Chọn một cách in bên dưới để hoàn tất đơn của ',
      middle: `${customer} và chuyển sang `,
      after: ':',
    }),
    historyTitleWord: 'Lịch sử đơn hàng',
    printViaBrowserBtn: 'In qua trình duyệt',
    confirmSimBtn: 'Xác nhận mô phỏng hóa đơn',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} Đơn ${receiptNo} đã chuyển sang Lịch sử đơn hàng.`,
    prepPrintErr: 'Đã xảy ra sự cố khi chuẩn bị in hóa đơn.',
    browserPrintedMsg: (receiptNo) =>
      `Hóa đơn ${receiptNo} đã in qua trình duyệt và chuyển sang Lịch sử đơn hàng.`,
    simConfirmedMsg: (receiptNo) =>
      `Đơn ${receiptNo} đã được xác nhận (Mô phỏng) và chuyển sang Lịch sử đơn hàng.`,
    incomingOrdersHeader: (storeName) => `Đơn hàng mới · ${storeName}`,
    incomingDesc: {
      p1: 'Danh sách đơn đang hoạt động từ khách của cửa hàng. Sau khi in hóa đơn xong, đơn tự động chuyển sang ',
      b1: 'Lịch sử đơn hàng',
      p2: '.',
    },
    refreshBtn: (count) => `Tải lại (${count})`,
    loadingIncoming: 'Đang tải danh sách đơn mới...',
    emptyIncomingTitle: 'Hiện chưa có đơn hàng mới nào',
    emptyIncomingDesc: {
      p1: 'Khi khách gửi đơn qua nút ',
      b1: 'Gửi đơn hàng',
      p2: ', đơn sẽ tự động hiển thị tại đây.',
    },
    itemsUnit: 'món',
    reviewOrderBtn: 'Xem đơn hàng',
    loadHistoryErr: 'Không thể tải kho lưu trữ lịch sử đơn hàng.',
    periodDaily: 'Hằng ngày',
    periodWeekly: 'Hằng tuần',
    periodMonthly: 'Hằng tháng',
    historyHeader: (storeName) => `Lịch sử đơn hàng · ${storeName}`,
    historySubtitle:
      'Kho lưu trữ nội bộ các đơn đã in hóa đơn. Nhấn vào từng dòng để xem chi tiết món và giờ 24h đầy đủ.',
    refreshHistoryAria: 'Tải lại lịch sử đơn hàng',
    refreshShortBtn: 'Làm mới',
    orderCountLabel: (periodLabel) => `Số đơn hàng (${periodLabel})`,
    totalTxValueLabel: 'Tổng giá trị giao dịch',
    loadingHistory: 'Đang tải lịch sử đơn hàng...',
    emptyHistoryTitle: 'Chưa có đơn nào in xong trong kỳ này',
    emptyHistoryDesc: {
      p1: 'Các đơn từ mục ',
      b1: 'Đơn hàng mới',
      p2: ' sau khi in xong hóa đơn sẽ tự động lưu tại đây.',
    },
    viewDetailArrow: 'Xem chi tiết →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Đã thanh toán',
    payStatusWaitingOnline: 'Chờ thanh toán',
    payStatusFailed: 'Thất bại',
    unpaidPrintBlockedShort: 'Vui lòng chờ thanh toán trực tuyến hoàn tất trước khi in.',
    unpaidPrintBlockedDesc:
      'Đơn trực tuyến này đang chờ thanh toán. Chức năng in hóa đơn sẽ mở sau khi xác nhận đã trả tiền.',
    verifyPaymentBtn: 'Xác nhận đã thanh toán',
    verifyingPaymentBtn: 'Đang xác minh...',
    simulateWebhookBtn: 'Mô phỏng Webhook đã trả (Thử)',
    simulatingWebhookBtn: 'Đang mô phỏng...',
    verifyPaymentOkMsg: (receiptNo) =>
      `Đã xác nhận thanh toán đơn ${receiptNo} và sẵn sàng đóng gói.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `Mô phỏng webhook ĐÃ THANH TOÁN thành công cho đơn ${receiptNo}.`,
    tabIncomingQueue: (count) => `Đơn mới (${count})`,
    tabPreparingQueue: (count) => `Đang chuẩn bị (${count})`,
    tabReadyPrintQueue: (count) => `Sẵn sàng in (${count})`,
    emptyPreparingTitle: 'Hiện chưa có đơn nào Sprinter đang chuẩn bị',
    emptyReadyPrintTitle: 'Hiện chưa có đơn nào sẵn sàng in hóa đơn',
    modalReceiptPreviewTitle: 'Xem trước hóa đơn khách',
    waitingSprinterBeforePrintNote: 'Đang chờ Sprinter hoàn tất kiểm hàng trước khi in hóa đơn.',
    openDetailPrintBtn: 'Xem chi tiết & hóa đơn',
  },
  tl: {
    disconnectedMsg: 'Nadiskonekta ang koneksyon ng Bluetooth printer.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'Halimbawang Mamimili',
    sampleProduct: 'Mantika 1L',
    sampleTitle: 'Halimbawang Resibo ng Tindahan',
    printerTitle: 'Ikonekta ang Printer ng Kahera',
    statusLabel: 'Status',
    connected: 'Nakakonekta',
    notConnected: 'Hindi Nakakonekta',
    deviceLabel: 'Device',
    readyToPrint: (device) => `Handa nang mag-print ng resibo nang direkta sa ${device}.`,
    btReadyDesc:
      'Ikonekta ang Bluetooth thermal printer (58mm/80mm) gamit ang Web Bluetooth API, o gumamit ng Browser Print / Receipt Simulation.',
    btUnsupportedDesc:
      'Hindi pa sinusuportahan ng browser/device na ito ang direktang Web Bluetooth. Kapag pinindot ang I-print ang Resibo, awtomatikong magbubukas ang Browser Print / Simulation.',
    previewReceiptBtn: 'Tingnan ang Format ng Resibo',
    disconnectPrinterBtn: 'Idiskonekta ang Printer',
    connectingBtn: 'Kumokonekta...',
    connectPrinterBtn: 'Ikonekta ang Printer',
    previewModalTitle: 'Preview ng Format ng Resibo sa Kahera',
    previewModalDesc: 'Browser print / simulation fallback para sa non-Bluetooth device',
    closePreviewAria: 'Isara ang preview ng resibo',
    testBrowserPrintBtn: 'Test Print sa Browser',
    closeBtn: 'Isara',
    reviewOrderSub: 'Suriin ang Pumasok na Order',
    historyDetailSub: 'Detalye ng Kasaysayan ng Order',
    defaultCustomer: 'Mamimili ng Tindahan',
    closeDetailAria: 'Isara ang detalye ng order',
    customerNameLabel: 'Pangalan ng Mamimili',
    phoneLabel: 'Numero ng Telepono',
    paymentStatusLabel: 'Status ng Pagbabayad',
    orderTimeLabel: 'Oras ng Pagpasok ng Order (24 Oras)',
    printedAtLabel: 'Nai-print',
    itemDetailsTitle: (count) => `Detalye ng mga Gamit (${count} item)`,
    subtotalLabel: 'Subtotal ng Gamit',
    serviceFeeLabel: 'Bayad sa Serbisyo ng App',
    totalTransactionLabel: 'Kabuuang Transaksyon',
    processingBtn: 'Pinoproseso...',
    printReceiptBtn: 'I-print ang Resibo',
    reprintReceiptBtn: 'I-print Muli ang Resibo',
    reprintBrowserOkMsg: (receiptNo) => `Muling nai-print ang resibong ${receiptNo} sa browser.`,
    printingBtn: 'Nagpi-print...',
    fallbackTitle: 'Preview at Fallback Print ng Resibo',
    fallbackOrderPrefix: 'Order',
    closeFallbackAria: 'Isara ang modal ng backup print',
    fallbackInstruction: (customer) => ({
      before: 'Pumili ng isa sa mga paraan ng pag-print sa ibaba para tapusin ang order ni ',
      middle: `${customer} at ilipat ito sa `,
      after: ':',
    }),
    historyTitleWord: 'Kasaysayan ng Order',
    printViaBrowserBtn: 'I-print via Browser',
    confirmSimBtn: 'Kumpirmahin ang Simulation ng Resibo',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} Ang Order ${receiptNo} ay inilipat sa Kasaysayan ng Order.`,
    prepPrintErr: 'Nagkaroon ng problema habang inihahanda ang pag-print ng resibo.',
    browserPrintedMsg: (receiptNo) =>
      `Nai-print ang resibong ${receiptNo} sa browser at inilipat sa Kasaysayan ng Order.`,
    simConfirmedMsg: (receiptNo) =>
      `Nakumpirma ang Order ${receiptNo} (Simulation) at inilipat sa Kasaysayan ng Order.`,
    incomingOrdersHeader: (storeName) => `Mga Pumasok na Order · ${storeName}`,
    incomingDesc: {
      p1: 'Listahan ng mga aktibong order mula sa mga mamimili. Pagkatapos mag-print ng resibo, awtomatikong lilipat sa ',
      b1: 'Kasaysayan ng Order',
      p2: '.',
    },
    refreshBtn: (count) => `I-reload (${count})`,
    loadingIncoming: 'Nilo-load ang mga pumasok na order...',
    emptyIncomingTitle: 'Wala pang pumasok na order sa ngayon',
    emptyIncomingDesc: {
      p1: 'Kapag nagsumite ng order ang mamimili gamit ang ',
      b1: 'Isumite ang Order',
      p2: ', awtomatiko itong lalabas dito.',
    },
    itemsUnit: 'gamit',
    reviewOrderBtn: 'Suriin ang Order',
    loadHistoryErr: 'Nabigong i-load ang kasaysayan ng mga order.',
    periodDaily: 'Araw-araw',
    periodWeekly: 'Lingguhan',
    periodMonthly: 'Buwanan',
    historyHeader: (storeName) => `Kasaysayan ng Order · ${storeName}`,
    historySubtitle:
      'Panloob na arkibo ng mga order na nai-print na ang resibo. Pindutin ang linya upang makita ang detalye at kumpletong oras.',
    refreshHistoryAria: 'I-reload ang kasaysayan ng order',
    refreshShortBtn: 'I-refresh',
    orderCountLabel: (periodLabel) => `Bilang ng Order (${periodLabel})`,
    totalTxValueLabel: 'Kabuuang Halaga ng Transaksyon',
    loadingHistory: 'Nilo-load ang kasaysayan ng order...',
    emptyHistoryTitle: 'Wala pang natapos i-print na order sa panahong ito',
    emptyHistoryDesc: {
      p1: 'Mga order mula sa tab na ',
      b1: 'Mga Pumasok na Order',
      p2: ' na nai-print na ang resibo ay awtomatikong pupunta rito.',
    },
    viewDetailArrow: 'Tingnan ang Detalye →',
    payStatusCash: 'Cash',
    payStatusPaid: 'Bayad Na',
    payStatusWaitingOnline: 'Naghihintay ng Bayad',
    payStatusFailed: 'Nabigo',
    unpaidPrintBlockedShort: 'Hintaying matapos ang online payment bago mag-print.',
    unpaidPrintBlockedDesc:
      'Naghihintay pa ng kumpirmasyon ng bayad ang online order na ito bago mabuksan ang pag-print ng resibo.',
    verifyPaymentBtn: 'Kumpirmahin na Bayad Na',
    verifyingPaymentBtn: 'Bineberipika...',
    simulateWebhookBtn: 'I-simulate ang Paid Webhook (Test)',
    simulatingWebhookBtn: 'Sinisimulate...',
    verifyPaymentOkMsg: (receiptNo) =>
      `Nakumpirma ang bayad ng order ${receiptNo} at handa nang ibalot.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `Matagumpay ang test webhook na BAYAD NA para sa order ${receiptNo}.`,
    tabIncomingQueue: (count) => `Papasok (${count})`,
    tabPreparingQueue: (count) => `Inihahanda (${count})`,
    tabReadyPrintQueue: (count) => `Handang I-print (${count})`,
    emptyPreparingTitle: 'Walang order na kasalukuyang inihahanda ng Sprinter',
    emptyReadyPrintTitle: 'Walang order na handang i-print sa ngayon',
    modalReceiptPreviewTitle: 'Preview ng Resibo ng Mamimili',
    waitingSprinterBeforePrintNote: 'Naghihintay na matapos ng Sprinter ang checklist bago makapag-print ng resibo.',
    openDetailPrintBtn: 'Tingnan ang Detalye at Resibo',
  },
  ko: {
    disconnectedMsg: '블루투스 프린터 연결이 해제되었습니다.',
    sampleStoreName: 'Duluin',
    sampleCustomer: '샘플 고객',
    sampleProduct: '식용유 1L',
    sampleTitle: '매장 영수증 샘플',
    printerTitle: '카운터 프린터 연결',
    statusLabel: '상태',
    connected: '연결됨',
    notConnected: '연결 안 됨',
    deviceLabel: '기기',
    readyToPrint: (device) => `${device}(으)로 바로 영수증을 인쇄할 준비가 되었습니다.`,
    btReadyDesc:
      'Web Bluetooth API로 블루투스 열전사 프린터(58mm/80mm)를 연결하거나 브라우저 인쇄 / 영수증 시뮬레이션을 사용하세요.',
    btUnsupportedDesc:
      '이 브라우저/기기는 직접 Web Bluetooth를 지원하지 않습니다. 영수증 인쇄를 누르면 자동으로 브라우저 인쇄 / 시뮬레이션 창이 열립니다.',
    previewReceiptBtn: '영수증 양식 미리보기',
    disconnectPrinterBtn: '프린터 연결 해제',
    connectingBtn: '연결 중...',
    connectPrinterBtn: '프린터 연결',
    previewModalTitle: '카운터 영수증 양식 미리보기',
    previewModalDesc: '블루투스 미지원 기기용 브라우저 인쇄 / 시뮬레이션 대체 방식',
    closePreviewAria: '영수증 미리보기 닫기',
    testBrowserPrintBtn: '브라우저 테스트 인쇄',
    closeBtn: '닫기',
    reviewOrderSub: '신규 주문 검토',
    historyDetailSub: '주문 내역 상세',
    defaultCustomer: '매장 고객',
    closeDetailAria: '주문 상세 닫기',
    customerNameLabel: '고객 성함',
    phoneLabel: '연락처',
    paymentStatusLabel: '결제 상태',
    orderTimeLabel: '주문 접수 시간 (24시간)',
    printedAtLabel: '인쇄 일시',
    itemDetailsTitle: (count) => `상품 상세 (${count}개 품목)`,
    subtotalLabel: '상품 소계',
    serviceFeeLabel: '앱 서비스 수수료',
    totalTransactionLabel: '총 결제 금액',
    processingBtn: '처리 중...',
    printReceiptBtn: '영수증 인쇄',
    reprintReceiptBtn: '영수증 재인쇄',
    reprintBrowserOkMsg: (receiptNo) => `영수증 ${receiptNo}을(를) 브라우저로 재인쇄했습니다.`,
    printingBtn: '인쇄 중...',
    fallbackTitle: '영수증 미리보기 및 대체 인쇄',
    fallbackOrderPrefix: '주문',
    closeFallbackAria: '대체 인쇄 창 닫기',
    fallbackInstruction: (customer) => ({
      before: '아래 인쇄 방법 중 하나를 선택하여 ',
      middle: `${customer} 고객님의 주문을 완료하고 `,
      after: '(으)로 이동하세요:',
    }),
    historyTitleWord: '주문 내역',
    printViaBrowserBtn: '브라우저로 인쇄',
    confirmSimBtn: '영수증 시뮬레이션 확인',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} 주문 ${receiptNo}이(가) 주문 내역으로 이동되었습니다.`,
    prepPrintErr: '영수증 인쇄를 준비하는 중 문제가 발생했습니다.',
    browserPrintedMsg: (receiptNo) =>
      `영수증 ${receiptNo}이(가) 브라우저로 인쇄되어 주문 내역으로 이동되었습니다.`,
    simConfirmedMsg: (receiptNo) =>
      `주문 ${receiptNo}이(가) 확인되어(시뮬레이션) 주문 내역으로 이동되었습니다.`,
    incomingOrdersHeader: (storeName) => `접수된 주문 · ${storeName}`,
    incomingDesc: {
      p1: '이 매장의 활성 고객 주문 목록입니다. 영수증 인쇄가 완료되면 주문은 자동으로 ',
      b1: '주문 내역',
      p2: '(으)로 이동합니다.',
    },
    refreshBtn: (count) => `새로고침 (${count})`,
    loadingIncoming: '접수된 주문 목록 불러오는 중...',
    emptyIncomingTitle: '현재 접수된 주문이 없습니다',
    emptyIncomingDesc: {
      p1: '고객이 ',
      b1: '주문 접수하기',
      p2: ' 버튼을 통해 주문을 보내면 자동으로 여기에 표시됩니다.',
    },
    itemsUnit: '개',
    reviewOrderBtn: '주문 확인',
    loadHistoryErr: '주문 내역 기록을 불러오지 못했습니다.',
    periodDaily: '일간',
    periodWeekly: '주간',
    periodMonthly: '월간',
    historyHeader: (storeName) => `주문 내역 · ${storeName}`,
    historySubtitle:
      '영수증 인쇄가 완료된 내부 주문 보관함입니다. 행을 클릭하여 상세 품목과 24시간 접수 시각을 확인하세요.',
    refreshHistoryAria: '주문 내역 새로고침',
    refreshShortBtn: '새로고침',
    orderCountLabel: (periodLabel) => `주문 건수 (${periodLabel})`,
    totalTxValueLabel: '총 거래 금액',
    loadingHistory: '주문 내역 불러오는 중...',
    emptyHistoryTitle: '해당 기간에 인쇄 완료된 주문이 없습니다',
    emptyHistoryDesc: {
      p1: '',
      b1: '접수된 주문',
      p2: ' 탭에서 영수증 인쇄를 마친 주문은 자동으로 이 보관함에 저장됩니다.',
    },
    viewDetailArrow: '상세 보기 →',
    payStatusCash: 'Cash',
    payStatusPaid: '결제 완료',
    payStatusWaitingOnline: '결제 대기 중',
    payStatusFailed: '실패',
    unpaidPrintBlockedShort: '온라인 결제가 완료된 후 영수증을 인쇄해 주세요.',
    unpaidPrintBlockedDesc:
      '이 온라인 주문은 아직 결제 대기 중입니다. 결제가 확인되면 영수증 인쇄가 활성화됩니다.',
    verifyPaymentBtn: '결제 완료 확인',
    verifyingPaymentBtn: '확인 중...',
    simulateWebhookBtn: '결제 완료 웹훅 시뮬레이션 (테스트)',
    simulatingWebhookBtn: '시뮬레이션 중...',
    verifyPaymentOkMsg: (receiptNo) =>
      `주문 ${receiptNo}의 결제가 확인되었으며 포장 준비가 완료되었습니다.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `주문 ${receiptNo}의 테스트 결제 웹훅이 성공했습니다.`,
    tabIncomingQueue: (count) => `접수됨 (${count})`,
    tabPreparingQueue: (count) => `준비 중 (${count})`,
    tabReadyPrintQueue: (count) => `출력 대기 (${count})`,
    emptyPreparingTitle: '현재 스프린터가 준비 중인 주문이 없습니다',
    emptyReadyPrintTitle: '현재 출력 대기 중인 주문이 없습니다',
    modalReceiptPreviewTitle: '고객 영수증 미리보기',
    waitingSprinterBeforePrintNote: '스프린터가 상품 체크리스트를 완료한 후 영수증을 인쇄할 수 있습니다.',
    openDetailPrintBtn: '상세 및 영수증 보기',
  },
  ja: {
    disconnectedMsg: 'Bluetoothプリンターの接続を切断しました。',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'サンプルお客様',
    sampleProduct: '食用油 1L',
    sampleTitle: '店舗レシートサンプル',
    printerTitle: 'レジプリンター接続',
    statusLabel: 'ステータス',
    connected: '接続済み',
    notConnected: '未接続',
    deviceLabel: 'デバイス',
    readyToPrint: (device) => `${device} へ直接レシートを印刷できます。`,
    btReadyDesc:
      'Web Bluetooth API でBluetoothサーマルプリンター（58mm/80mm）を接続するか、ブラウザ印刷／レシートシミュレーションをご利用ください。',
    btUnsupportedDesc:
      'このブラウザ／端末は直接の Web Bluetooth に未対応です。レシート印刷を押すと自動的にブラウザ印刷・プレビュー画面が開きます。',
    previewReceiptBtn: 'レシート形式をプレビュー',
    disconnectPrinterBtn: 'プリンター切断',
    connectingBtn: '接続中...',
    connectPrinterBtn: 'プリンター接続',
    previewModalTitle: 'レジレシート形式プレビュー',
    previewModalDesc: 'Bluetooth非対応端末向けのブラウザ印刷／シミュレーション代替',
    closePreviewAria: 'レシートプレビューを閉じる',
    testBrowserPrintBtn: 'ブラウザでテスト印刷',
    closeBtn: '閉じる',
    reviewOrderSub: '受信注文の確認',
    historyDetailSub: '注文履歴の詳細',
    defaultCustomer: '店舗のお客様',
    closeDetailAria: '注文詳細を閉じる',
    customerNameLabel: 'お客様名',
    phoneLabel: '電話番号',
    paymentStatusLabel: 'お支払い状況',
    orderTimeLabel: '注文受信時刻（24時間）',
    printedAtLabel: '印刷日時',
    itemDetailsTitle: (count) => `商品内訳（${count}点）`,
    subtotalLabel: '商品小計',
    serviceFeeLabel: 'アプリサービス料',
    totalTransactionLabel: '取引合計',
    processingBtn: '処理中...',
    printReceiptBtn: 'レシート印刷',
    reprintReceiptBtn: 'レシート再印刷',
    reprintBrowserOkMsg: (receiptNo) => `レシート ${receiptNo} をブラウザで再印刷しました。`,
    printingBtn: '印刷中...',
    fallbackTitle: 'レシートプレビュー＆代替印刷',
    fallbackOrderPrefix: '注文',
    closeFallbackAria: '代替印刷モーダルを閉じる',
    fallbackInstruction: (customer) => ({
      before: '以下の印刷方法のいずれかを選んで、',
      middle: `${customer} 様のご注文を完了し、`,
      after: 'へ移動してください:',
    }),
    historyTitleWord: '注文履歴',
    printViaBrowserBtn: 'ブラウザで印刷',
    confirmSimBtn: 'レシートシミュレーション確定',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} 注文 ${receiptNo} を注文履歴へ移動しました。`,
    prepPrintErr: 'レシート印刷の準備中に問題が発生しました。',
    browserPrintedMsg: (receiptNo) =>
      `レシート ${receiptNo} をブラウザ印刷し、注文履歴へ移動しました。`,
    simConfirmedMsg: (receiptNo) =>
      `注文 ${receiptNo} を確定（シミュレーション）し、注文履歴へ移動しました。`,
    incomingOrdersHeader: (storeName) => `新規注文 · ${storeName}`,
    incomingDesc: {
      p1: '当店舗のお客様からの有効な注文一覧です。レシート印刷が完了すると、注文は自動的に ',
      b1: '注文履歴',
      p2: ' へ移動します。',
    },
    refreshBtn: (count) => `再読み込み (${count})`,
    loadingIncoming: '新規注文を読み込み中...',
    emptyIncomingTitle: '現在、新規注文はありません',
    emptyIncomingDesc: {
      p1: 'お客様が ',
      b1: '注文を送信',
      p2: ' ボタンから注文すると、自動的にここへ表示されます。',
    },
    itemsUnit: '点',
    reviewOrderBtn: '注文を確認',
    loadHistoryErr: '注文履歴アーカイブの読み込みに失敗しました。',
    periodDaily: '日次',
    periodWeekly: '週次',
    periodMonthly: '月次',
    historyHeader: (storeName) => `注文履歴 · ${storeName}`,
    historySubtitle:
      'レシート印刷済みの社内注文アーカイブです。各行をクリックして商品詳細と24時間時刻を確認できます。',
    refreshHistoryAria: '注文履歴を更新',
    refreshShortBtn: '更新',
    orderCountLabel: (periodLabel) => `注文件数（${periodLabel}）`,
    totalTxValueLabel: '合計取引金額',
    loadingHistory: '注文履歴を読み込み中...',
    emptyHistoryTitle: 'この期間に印刷済みの注文はまだありません',
    emptyHistoryDesc: {
      p1: '',
      b1: '新規注文',
      p2: ' タブでレシート印刷が完了した注文は自動的にここへ保存されます。',
    },
    viewDetailArrow: '詳細を見る →',
    payStatusCash: 'Cash',
    payStatusPaid: '支払い済み',
    payStatusWaitingOnline: '支払い待ち',
    payStatusFailed: '失敗',
    unpaidPrintBlockedShort: '印刷する前にオンライン決済の完了をお待ちください。',
    unpaidPrintBlockedDesc:
      'このオンライン注文はまだ支払い待ちです。支払いが確認されるとレシート印刷が可能になります。',
    verifyPaymentBtn: '支払い済みに確定',
    verifyingPaymentBtn: '確認中...',
    simulateWebhookBtn: '支払い済みWebhookテスト',
    simulatingWebhookBtn: '実行中...',
    verifyPaymentOkMsg: (receiptNo) =>
      `注文 ${receiptNo} のお支払いが確認され、梱包準備完了です。`,
    simulateWebhookOkMsg: (receiptNo) =>
      `注文 ${receiptNo} の支払い済みテストWebhookが成功しました。`,
    tabIncomingQueue: (count) => `新規受付 (${count})`,
    tabPreparingQueue: (count) => `準備中 (${count})`,
    tabReadyPrintQueue: (count) => `印刷待ち (${count})`,
    emptyPreparingTitle: '現在スプリンターが準備中の注文はありません',
    emptyReadyPrintTitle: '現在レシート印刷待ちの注文はありません',
    modalReceiptPreviewTitle: 'お客様レシートプレビュー',
    waitingSprinterBeforePrintNote: 'スプリンターが準備チェックリストを完了するとレシートを印刷できます。',
    openDetailPrintBtn: '詳細とレシートを見る',
  },
  ar: {
    disconnectedMsg: 'تم قطع اتصال طابعة البلوتوث.',
    sampleStoreName: 'Duluin',
    sampleCustomer: 'عميل تجريبي',
    sampleProduct: 'زيت طهي 1 لتر',
    sampleTitle: 'نموذج إيصال المتجر',
    printerTitle: 'توصيل طابعة الصندوق',
    statusLabel: 'الحالة',
    connected: 'متصلة',
    notConnected: 'غير متصلة',
    deviceLabel: 'الجهاز',
    readyToPrint: (device) => `جاهزة لطباعة الإيصالات مباشرة إلى ${device}.`,
    btReadyDesc:
      'وصّل طابعة بلوتوث حرارية (58mm/80mm) عبر Web Bluetooth API، أو استخدم بديل الطباعة عبر المتصفح / محاكاة الإيصال.',
    btUnsupportedDesc:
      'هذا المتصفح/الجهاز لا يدعم Web Bluetooth المباشر بعد. عند الضغط على طباعة الإيصال ستفتح معاينة وطباعة المتصفح تلقائيًا.',
    previewReceiptBtn: 'معاينة شكل الإيصال',
    disconnectPrinterBtn: 'فصل الطابعة',
    connectingBtn: 'جارٍ التوصيل...',
    connectPrinterBtn: 'توصيل الطابعة',
    previewModalTitle: 'معاينة تنسيق إيصال الصندوق',
    previewModalDesc: 'بديل الطباعة عبر المتصفح / المحاكاة للأجهزة غير الداعمة للبلوتوث',
    closePreviewAria: 'إغلاق معاينة الإيصال',
    testBrowserPrintBtn: 'اختبار طباعة المتصفح',
    closeBtn: 'إغلاق',
    reviewOrderSub: 'مراجعة الطلب الوارد',
    historyDetailSub: 'تفاصيل سجل الطلبات',
    defaultCustomer: 'عميل المتجر',
    closeDetailAria: 'إغلاق تفاصيل الطلب',
    customerNameLabel: 'اسم العميل',
    phoneLabel: 'رقم الهاتف',
    paymentStatusLabel: 'حالة الدفع',
    orderTimeLabel: 'وقت وصول الطلب (24 ساعة)',
    printedAtLabel: 'طُبع في',
    itemDetailsTitle: (count) => `تفاصيل الأصناف (${count} أصناف)`,
    subtotalLabel: 'المجموع الفرعي للأصناف',
    serviceFeeLabel: 'رسوم خدمة التطبيق',
    totalTransactionLabel: 'إجمالي المعاملة',
    processingBtn: 'جارٍ المعالجة...',
    printReceiptBtn: 'طباعة الإيصال',
    reprintReceiptBtn: 'إعادة طباعة الإيصال',
    reprintBrowserOkMsg: (receiptNo) => `تمت إعادة طباعة الإيصال ${receiptNo} عبر المتصفح.`,
    printingBtn: 'جارٍ الطباعة...',
    fallbackTitle: 'معاينة والطباعة البديلة للإيصال',
    fallbackOrderPrefix: 'طلب',
    closeFallbackAria: 'إغلاق نافذة الطباعة البديلة',
    fallbackInstruction: (customer) => ({
      before: 'اختر إحدى طرق الطباعة أدناه لإتمام طلب ',
      middle: `${customer} ونقله إلى `,
      after: ':',
    }),
    historyTitleWord: 'سجل الطلبات',
    printViaBrowserBtn: 'الطباعة عبر المتصفح',
    confirmSimBtn: 'تأكيد محاكاة الإيصال',
    movedToHistoryMsg: (base, receiptNo) =>
      `${base} تم نقل الطلب ${receiptNo} إلى سجل الطلبات.`,
    prepPrintErr: 'حدثت مشكلة أثناء تجهيز طباعة الإيصال.',
    browserPrintedMsg: (receiptNo) =>
      `تمت طباعة الإيصال ${receiptNo} عبر المتصفح ونقله إلى سجل الطلبات.`,
    simConfirmedMsg: (receiptNo) =>
      `تم تأكيد الطلب ${receiptNo} (محاكاة الإيصال) ونقله إلى سجل الطلبات.`,
    incomingOrdersHeader: (storeName) => `الطلبات الواردة · ${storeName}`,
    incomingDesc: {
      p1: 'قائمة الطلبات النشطة من عملاء هذا المتجر. بعد إتمام طباعة الإيصال، ينتقل الطلب تلقائيًا إلى ',
      b1: 'سجل الطلبات',
      p2: '.',
    },
    refreshBtn: (count) => `تحديث (${count})`,
    loadingIncoming: 'جارٍ تحميل الطلبات الواردة...',
    emptyIncomingTitle: 'لا توجد طلبات واردة حاليًا',
    emptyIncomingDesc: {
      p1: 'عندما يرسل العميل طلبًا عبر زر ',
      b1: 'إرسال الطلب',
      p2: '، سيظهر هنا تلقائيًا.',
    },
    itemsUnit: 'أصناف',
    reviewOrderBtn: 'مراجعة الطلب',
    loadHistoryErr: 'فشل تحميل أرشيف سجل الطلبات.',
    periodDaily: 'يومي',
    periodWeekly: 'أسبوعي',
    periodMonthly: 'شهري',
    historyHeader: (storeName) => `سجل الطلبات · ${storeName}`,
    historySubtitle:
      'أرشيف داخلي للطلبات التي تم طباعة إيصالاتها. اضغط على أي صف لعرض تفاصيل الأصناف والتوقيت بنظام 24 ساعة.',
    refreshHistoryAria: 'تحديث سجل الطلبات',
    refreshShortBtn: 'تحديث',
    orderCountLabel: (periodLabel) => `عدد الطلبات (${periodLabel})`,
    totalTxValueLabel: 'إجمالي قيمة المعاملات',
    loadingHistory: 'جارٍ تحميل سجل الطلبات...',
    emptyHistoryTitle: 'لا توجد طلبات مطبوعة في هذه الفترة بعد',
    emptyHistoryDesc: {
      p1: 'الطلبات من تبويب ',
      b1: 'الطلبات الواردة',
      p2: ' التي تمت طباعة إيصالاتها تنتقل تلقائيًا إلى هذا الأرشيف.',
    },
    viewDetailArrow: 'عرض التفاصيل ←',
    payStatusCash: 'Cash',
    payStatusPaid: 'مدفوع',
    payStatusWaitingOnline: 'بانتظار الدفع',
    payStatusFailed: 'فشل',
    unpaidPrintBlockedShort: 'انتظر إتمام الدفع الإلكتروني قبل الطباعة.',
    unpaidPrintBlockedDesc:
      'هذا الطلب الإلكتروني ما زال بانتظار الدفع. تتفعّل الطباعة فور تأكيد الدفع.',
    verifyPaymentBtn: 'تأكيد أنه مدفوع',
    verifyingPaymentBtn: 'جارٍ التحقق...',
    simulateWebhookBtn: 'محاكاة Webhook مدفوع (اختبار)',
    simulatingWebhookBtn: 'جارٍ المحاكاة...',
    verifyPaymentOkMsg: (receiptNo) =>
      `تم تأكيد دفع الطلب ${receiptNo} وهو جاهز للتجهيز.`,
    simulateWebhookOkMsg: (receiptNo) =>
      `نجحت محاكاة إشعار الدفع للطلب ${receiptNo}.`,
    tabIncomingQueue: (count) => `الطلبات الواردة (${count})`,
    tabPreparingQueue: (count) => `قيد التجهيز (${count})`,
    tabReadyPrintQueue: (count) => `جاهز للطباعة (${count})`,
    emptyPreparingTitle: 'لا توجد طلبات قيد التجهيز حالياً',
    emptyReadyPrintTitle: 'لا توجد طلبات جاهزة للطباعة حالياً',
    modalReceiptPreviewTitle: 'معاينة إيصال العميل',
    waitingSprinterBeforePrintNote: 'بانتظار إكمال المُجهز لقائمة الفحص قبل طباعة الإيصال.',
    openDetailPrintBtn: 'عرض التفاصيل والإيصال',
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
    reprintReceiptBtn: 'Reimprimir Recibo',
    reprintBrowserOkMsg: (receiptNo) => `Recibo ${receiptNo} reimpresso no navegador.`,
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
    payStatusCash: 'Dinheiro',
    payStatusPaid: 'Pago',
    payStatusWaitingOnline: 'Aguardando Pagamento',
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
    tabIncomingQueue: (count) => `Recebidos (${count})`,
    tabPreparingQueue: (count) => `Em Preparo (${count})`,
    tabReadyPrintQueue: (count) => `Prontos p/ Imprimir (${count})`,
    emptyPreparingTitle: 'Nenhum pedido em separação no momento',
    emptyReadyPrintTitle: 'Nenhum pedido pronto para imprimir no momento',
    modalReceiptPreviewTitle: 'Pré-visualização do Recibo',
    waitingSprinterBeforePrintNote: 'Aguardando o Sprinter concluir o checklist antes de imprimir o recibo.',
    openDetailPrintBtn: 'Ver Detalhes e Recibo',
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
    reprintReceiptBtn: 'Cetak Semula Resit',
    reprintBrowserOkMsg: (receiptNo) => `Resit ${receiptNo} dicetak semula melalui pelayar.`,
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
    tabIncomingQueue: (count) => `Pesanan Masuk (${count})`,
    tabPreparingQueue: (count) => `Sedang Disiapkan (${count})`,
    tabReadyPrintQueue: (count) => `Sedia Cetak (${count})`,
    emptyPreparingTitle: 'Tiada pesanan sedang disiapkan oleh Sprinter buat masa ini',
    emptyReadyPrintTitle: 'Tiada pesanan sedia cetak buat masa ini',
    modalReceiptPreviewTitle: 'Pratonton Resit Pelanggan',
    waitingSprinterBeforePrintNote: 'Menunggu Sprinter menyelesaikan senarai semak sebelum mencetak resit.',
    openDetailPrintBtn: 'Lihat Butiran & Resit',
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

interface OrdersPrepCopy {
  readyCashierWithSprinter: (name: string) => string;
  readyCashierPriority: string;
  preparingBy: (name: string) => string;
  doneWithSprinter: (name: string) => string;
  donePrintedCashier: string;
  waitingSprinterClaim: string;
  notClaimedYet: string;
  defaultSprinter: string;
  sprinterPrepStatusLabel: string;
  emptyItemsShort: (count: number) => string;
  emptyItemsZero: (count: number) => string;
  itemEmptyBadge: string;
  itemAvailableBadge: string;
  itemEmptyParen: string;
  orderNumberPrefix: string;
  timeSuffix: string;
  moreItemsCount: (count: number) => string;
  subtotalShort: string;
  totalShort: string;
  receiptTitle: (receiptNo: string) => string;
  printerBrowserLabel: string;
  printerSimLabel: string;
}

const ORDERS_PREP_COPY: Record<AppLanguage, OrdersPrepCopy> = {
  id: {
    readyCashierWithSprinter: (n) => `Siap Diambil Kasir · ${n}`,
    readyCashierPriority: 'Siap Diambil Kasir (Jalur Prioritas)',
    preparingBy: (n) => `Sedang disiapkan oleh ${n}`,
    doneWithSprinter: (n) => `Selesai · Disiapkan ${n}`,
    donePrintedCashier: 'Selesai Dicetak Kasir',
    waitingSprinterClaim: 'Menunggu Sprinter mengambil pesanan',
    notClaimedYet: 'Belum diambil',
    defaultSprinter: 'Sprinter Toko',
    sprinterPrepStatusLabel: 'Status Penyiapan Sprinter',
    emptyItemsShort: (c) => ` · ${c} barang kosong`,
    emptyItemsZero: (c) => ` · ${c} barang kosong (Rp 0)`,
    itemEmptyBadge: '· Barang Kosong',
    itemAvailableBadge: '· Tersedia',
    itemEmptyParen: '(KOSONG)',
    orderNumberPrefix: 'Order #',
    timeSuffix: ' WIB',
    moreItemsCount: (c) => `, +${c} item`,
    subtotalShort: 'Subtotal',
    totalShort: 'Total',
    receiptTitle: (r) => `Struk ${r}`,
    printerBrowserLabel: 'Cetak Browser',
    printerSimLabel: 'Simulasi Struk Digital',
  },
  en: {
    readyCashierWithSprinter: (n) => `Ready at Cashier · ${n}`,
    readyCashierPriority: 'Ready at Cashier (Priority Lane)',
    preparingBy: (n) => `Being prepared by ${n}`,
    doneWithSprinter: (n) => `Completed · Prepared by ${n}`,
    donePrintedCashier: 'Printed by Cashier',
    waitingSprinterClaim: 'Waiting for Sprinter to claim order',
    notClaimedYet: 'Not claimed yet',
    defaultSprinter: 'Store Sprinter',
    sprinterPrepStatusLabel: 'Sprinter Preparation Status',
    emptyItemsShort: (c) => ` · ${c} out of stock`,
    emptyItemsZero: (c) => ` · ${c} out of stock (Rp 0)`,
    itemEmptyBadge: '· Out of Stock',
    itemAvailableBadge: '· Available',
    itemEmptyParen: '(EMPTY)',
    orderNumberPrefix: 'Order #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} more`,
    subtotalShort: 'Subtotal',
    totalShort: 'Total',
    receiptTitle: (r) => `Receipt ${r}`,
    printerBrowserLabel: 'Browser Print',
    printerSimLabel: 'Digital Receipt Simulation',
  },
  de: {
    readyCashierWithSprinter: (n) => `Abholbereit an Kasse · ${n}`,
    readyCashierPriority: 'Abholbereit an Kasse (Prioritätsspur)',
    preparingBy: (n) => `Wird vorbereitet von ${n}`,
    doneWithSprinter: (n) => `Fertig · Vorbereitet von ${n}`,
    donePrintedCashier: 'An Kasse gedruckt',
    waitingSprinterClaim: 'Wartet auf Übernahme durch Sprinter',
    notClaimedYet: 'Noch nicht übernommen',
    defaultSprinter: 'Markt-Sprinter',
    sprinterPrepStatusLabel: 'Sprinter-Vorbereitungsstatus',
    emptyItemsShort: (c) => ` · ${c} nicht vorrätig`,
    emptyItemsZero: (c) => ` · ${c} nicht vorrätig (Rp 0)`,
    itemEmptyBadge: '· Nicht vorrätig',
    itemAvailableBadge: '· Verfügbar',
    itemEmptyParen: '(LEER)',
    orderNumberPrefix: 'Bestellung #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} weitere`,
    subtotalShort: 'Zwischensumme',
    totalShort: 'Gesamt',
    receiptTitle: (r) => `Bon ${r}`,
    printerBrowserLabel: 'Browser-Druck',
    printerSimLabel: 'Digitale Bon-Simulation',
  },
  vi: {
    readyCashierWithSprinter: (n) => `Sẵn sàng tại thu ngân · ${n}`,
    readyCashierPriority: 'Sẵn sàng tại thu ngân (Làn ưu tiên)',
    preparingBy: (n) => `Đang được chuẩn bị bởi ${n}`,
    doneWithSprinter: (n) => `Hoàn tất · Chuẩn bị bởi ${n}`,
    donePrintedCashier: 'Thu ngân đã in',
    waitingSprinterClaim: 'Đang chờ Sprinter nhận đơn',
    notClaimedYet: 'Chưa nhận',
    defaultSprinter: 'Sprinter Cửa hàng',
    sprinterPrepStatusLabel: 'Trạng thái chuẩn bị Sprinter',
    emptyItemsShort: (c) => ` · ${c} hết hàng`,
    emptyItemsZero: (c) => ` · ${c} hết hàng (Rp 0)`,
    itemEmptyBadge: '· Hết hàng',
    itemAvailableBadge: '· Có sẵn',
    itemEmptyParen: '(HẾT)',
    orderNumberPrefix: 'Đơn #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} món`,
    subtotalShort: 'Tạm tính',
    totalShort: 'Tổng cộng',
    receiptTitle: (r) => `Hóa đơn ${r}`,
    printerBrowserLabel: 'In qua trình duyệt',
    printerSimLabel: 'Mô phỏng hóa đơn điện tử',
  },
  tl: {
    readyCashierWithSprinter: (n) => `Handa na sa Kahera · ${n}`,
    readyCashierPriority: 'Handa na sa Kahera (Priority Lane)',
    preparingBy: (n) => `Inihahanda ni ${n}`,
    doneWithSprinter: (n) => `Tapos na · Inihanda ni ${n}`,
    donePrintedCashier: 'Na-print ng Kahera',
    waitingSprinterClaim: 'Naghihintay ng Sprinter na kukuha ng order',
    notClaimedYet: 'Hindi pa kinukuha',
    defaultSprinter: 'Sprinter ng Tindahan',
    sprinterPrepStatusLabel: 'Katayuan ng Paghahanda ng Sprinter',
    emptyItemsShort: (c) => ` · ${c} walang stock`,
    emptyItemsZero: (c) => ` · ${c} walang stock (Rp 0)`,
    itemEmptyBadge: '· Walang Stock',
    itemAvailableBadge: '· Available',
    itemEmptyParen: '(UBOS)',
    orderNumberPrefix: 'Order #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} pa`,
    subtotalShort: 'Subtotal',
    totalShort: 'Kabuuan',
    receiptTitle: (r) => `Resibo ${r}`,
    printerBrowserLabel: 'Browser Print',
    printerSimLabel: 'Digital Receipt Simulation',
  },
  ko: {
    readyCashierWithSprinter: (n) => `계산대 준비 완료 · ${n}`,
    readyCashierPriority: '계산대 준비 완료 (우선 레인)',
    preparingBy: (n) => `${n}님이 준비 중`,
    doneWithSprinter: (n) => `완료 · ${n} 준비`,
    donePrintedCashier: '계산대 출력 완료',
    waitingSprinterClaim: '스프린터 수락 대기 중',
    notClaimedYet: '미배정',
    defaultSprinter: '매장 스프린터',
    sprinterPrepStatusLabel: '스프린터 준비 상태',
    emptyItemsShort: (c) => ` · 품절 ${c}건`,
    emptyItemsZero: (c) => ` · 품절 ${c}건 (Rp 0)`,
    itemEmptyBadge: '· 품절',
    itemAvailableBadge: '· 있음',
    itemEmptyParen: '(품절)',
    orderNumberPrefix: '주문 #',
    timeSuffix: '',
    moreItemsCount: (c) => `, 외 ${c}건`,
    subtotalShort: '소계',
    totalShort: '합계',
    receiptTitle: (r) => `영수증 ${r}`,
    printerBrowserLabel: '브라우저 인쇄',
    printerSimLabel: '디지털 영수증 시뮬레이션',
  },
  ja: {
    readyCashierWithSprinter: (n) => `レジ受取可能 · ${n}`,
    readyCashierPriority: 'レジ受取可能（優先レーン）',
    preparingBy: (n) => `${n} が準備中`,
    doneWithSprinter: (n) => `完了 · ${n} 準備`,
    donePrintedCashier: 'レジ印刷完了',
    waitingSprinterClaim: 'スプリンターの引き受け待ち',
    notClaimedYet: '未引き受け',
    defaultSprinter: '店舗スプリンター',
    sprinterPrepStatusLabel: 'スプリンター準備状況',
    emptyItemsShort: (c) => ` · 欠品 ${c}点`,
    emptyItemsZero: (c) => ` · 欠品 ${c}点 (Rp 0)`,
    itemEmptyBadge: '· 在庫切れ',
    itemAvailableBadge: '· 在庫あり',
    itemEmptyParen: '(欠品)',
    orderNumberPrefix: '注文 #',
    timeSuffix: '',
    moreItemsCount: (c) => `、他 ${c}点`,
    subtotalShort: '小計',
    totalShort: '合計',
    receiptTitle: (r) => `レシート ${r}`,
    printerBrowserLabel: 'ブラウザ印刷',
    printerSimLabel: 'デジタルレシート',
  },
  ar: {
    readyCashierWithSprinter: (n) => `جاهز عند الكاشير · ${n}`,
    readyCashierPriority: 'جاهز عند الكاشير (المسار السريع)',
    preparingBy: (n) => `قيد التجهيز بواسطة ${n}`,
    doneWithSprinter: (n) => `مكتمل · جهّزه ${n}`,
    donePrintedCashier: 'تمت الطباعة عند الكاشير',
    waitingSprinterClaim: 'بانتظار استلام المُجهز للطلب',
    notClaimedYet: 'لم يُستلم بعد',
    defaultSprinter: 'مُجهز المتجر',
    sprinterPrepStatusLabel: 'حالة تجهيز المُجهز',
    emptyItemsShort: (c) => ` · ${c} غير متوفر`,
    emptyItemsZero: (c) => ` · ${c} غير متوفر (Rp 0)`,
    itemEmptyBadge: '· غير متوفر',
    itemAvailableBadge: '· متوفر',
    itemEmptyParen: '(ناقص)',
    orderNumberPrefix: 'طلب #',
    timeSuffix: '',
    moreItemsCount: (c) => `، +${c} أصناف`,
    subtotalShort: 'المجموع الفرعي',
    totalShort: 'الإجمالي',
    receiptTitle: (r) => `إيصال ${r}`,
    printerBrowserLabel: 'طباعة المتصفح',
    printerSimLabel: 'محاكاة الإيصال الرقمي',
  },
  zh: {
    readyCashierWithSprinter: (n) => `收银台待取 · ${n}`,
    readyCashierPriority: '收银台待取（优先通道）',
    preparingBy: (n) => `正由 ${n} 拣货准备`,
    doneWithSprinter: (n) => `已完成 · 由 ${n} 备货`,
    donePrintedCashier: '收银台已打印小票',
    waitingSprinterClaim: '等待拣货员接单',
    notClaimedYet: '暂未接单',
    defaultSprinter: '门店拣货员',
    sprinterPrepStatusLabel: '拣货员备货状态',
    emptyItemsShort: (c) => ` · ${c} 件缺货`,
    emptyItemsZero: (c) => ` · ${c} 件缺货 (Rp 0)`,
    itemEmptyBadge: '· 缺货',
    itemAvailableBadge: '· 有货',
    itemEmptyParen: '(缺货)',
    orderNumberPrefix: '订单 #',
    timeSuffix: '',
    moreItemsCount: (c) => `，另有 ${c} 项`,
    subtotalShort: '小计',
    totalShort: '总计',
    receiptTitle: (r) => `小票 ${r}`,
    printerBrowserLabel: '浏览器打印',
    printerSimLabel: '电子小票模拟',
  },
  pt: {
    readyCashierWithSprinter: (n) => `Pronto no Caixa · ${n}`,
    readyCashierPriority: 'Pronto no Caixa (Fila Prioritária)',
    preparingBy: (n) => `Sendo separado por ${n}`,
    doneWithSprinter: (n) => `Concluído · Separado por ${n}`,
    donePrintedCashier: 'Impresso no Caixa',
    waitingSprinterClaim: 'Aguardando Sprinter assumir o pedido',
    notClaimedYet: 'Ainda não assumido',
    defaultSprinter: 'Sprinter da Loja',
    sprinterPrepStatusLabel: 'Status da Separação (Sprinter)',
    emptyItemsShort: (c) => ` · ${c} em falta`,
    emptyItemsZero: (c) => ` · ${c} em falta (Rp 0)`,
    itemEmptyBadge: '· Sem Estoque',
    itemAvailableBadge: '· Disponível',
    itemEmptyParen: '(FALTA)',
    orderNumberPrefix: 'Pedido #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} itens`,
    subtotalShort: 'Subtotal',
    totalShort: 'Total',
    receiptTitle: (r) => `Recibo ${r}`,
    printerBrowserLabel: 'Impressão no Navegador',
    printerSimLabel: 'Simulação de Recibo Digital',
  },
  ms: {
    readyCashierWithSprinter: (n) => `Sedia di Kaunter · ${n}`,
    readyCashierPriority: 'Sedia di Kaunter (Laluan Keutamaan)',
    preparingBy: (n) => `Sedang disiapkan oleh ${n}`,
    doneWithSprinter: (n) => `Selesai · Disiapkan ${n}`,
    donePrintedCashier: 'Selesai Dicetak Juruwang',
    waitingSprinterClaim: 'Menunggu Sprinter mengambil pesanan',
    notClaimedYet: 'Belum diambil',
    defaultSprinter: 'Sprinter Kedai',
    sprinterPrepStatusLabel: 'Status Penyediaan Sprinter',
    emptyItemsShort: (c) => ` · ${c} barang kosong`,
    emptyItemsZero: (c) => ` · ${c} barang kosong (Rp 0)`,
    itemEmptyBadge: '· Stok Habis',
    itemAvailableBadge: '· Tersedia',
    itemEmptyParen: '(KOSONG)',
    orderNumberPrefix: 'Pesanan #',
    timeSuffix: '',
    moreItemsCount: (c) => `, +${c} lagi`,
    subtotalShort: 'Subjumlah',
    totalShort: 'Jumlah',
    receiptTitle: (r) => `Resit ${r}`,
    printerBrowserLabel: 'Cetak Pelayar',
    printerSimLabel: 'Simulasi Resit Digital',
  },
};

function getOrderPrepMeta(
  order: SalesOrderRecord,
  language: AppLanguage
): {
  label: string;
  textClass: string;
  badgeClass: string;
  emptyCount: number;
  sprinterLabel: string;
} {
  const prepCopy = ORDERS_PREP_COPY[language] || ORDERS_PREP_COPY.id;
  const emptyCount = order.items.filter((it) => it.prepStatus === 'empty').length;
  const sprinterName = (order.assignedSprinterName || '').trim();
  if (order.status === 'ready_for_pickup') {
    return {
      label: sprinterName
        ? prepCopy.readyCashierWithSprinter(sprinterName)
        : prepCopy.readyCashierPriority,
      textClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      emptyCount,
      sprinterLabel: sprinterName || prepCopy.defaultSprinter,
    };
  }
  if (order.status === 'preparing') {
    return {
      label: prepCopy.preparingBy(sprinterName || prepCopy.defaultSprinter),
      textClass: 'text-[#0369A1]',
      badgeClass: 'bg-sky-50 text-[#0369A1] border-sky-200',
      emptyCount,
      sprinterLabel: sprinterName || prepCopy.defaultSprinter,
    };
  }
  if (order.status === 'printed') {
    return {
      label: sprinterName ? prepCopy.doneWithSprinter(sprinterName) : prepCopy.donePrintedCashier,
      textClass: 'text-slate-600',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      emptyCount,
      sprinterLabel: sprinterName || '-',
    };
  }
  return {
    label: prepCopy.waitingSprinterClaim,
    textClass: 'text-amber-700',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    emptyCount,
    sprinterLabel: prepCopy.notClaimedYet,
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
    receiptNumber: formatStoreDisplayOrderNumber(copy.sampleStoreName, 1),
    displayOrderNumber: formatStoreDisplayOrderNumber(copy.sampleStoreName, 1),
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
  onReprintOrder?: (order: SalesOrderRecord) => void;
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
  onReprintOrder,
  onVerifyOnlinePayment,
  onSimulateWebhookPayment,
}) => {
  const { language } = useI18n();
  const copy = ORDERS_COPY[language] || ORDERS_COPY.id;
  const prepCopy = ORDERS_PREP_COPY[language] || ORDERS_PREP_COPY.id;
  if (!order) return null;

  const safeItems = Array.isArray(order.items) ? order.items : [];
  const totalItems = safeItems.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0);
  const payMeta = getOrderPaymentMeta(order, copy);
  const prepMeta = getOrderPrepMeta(order, language);
  const isReadyForPrint = order.status === 'ready_for_pickup';
  const modalReceiptLines = isReadyForPrint
    ? buildReceiptTextLines(salesOrderToReceiptPayload(order, storeName))
    : [];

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
              {order.customerName || copy.defaultCustomer} ({getOrderDisplayNumber(order, storeName)})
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
                {prepCopy.sprinterPrepStatusLabel}
              </span>
              <span className={`text-xs font-extrabold ${prepMeta.textClass}`}>
                {prepMeta.label}
                {prepMeta.emptyCount > 0 ? prepCopy.emptyItemsShort(prepMeta.emptyCount) : ''}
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
              {safeItems.map((item, idx) => {
                const isEmpty = item.prepStatus === 'empty';
                const isReady = item.checked === true || item.prepStatus === 'ready';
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
                            {prepCopy.itemEmptyBadge}
                          </span>
                        )}
                        {isReady && (
                          <span className="text-[11px] font-bold text-emerald-700">
                            {prepCopy.itemAvailableBadge}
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

          {/* Struk Konsumen Preview ONLY inside Modal when Orderan Siap Cetak */}
          {mode === 'incoming' && isReadyForPrint && modalReceiptLines.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-display text-sm font-extrabold text-emerald-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-emerald-600" />
                {copy.modalReceiptPreviewTitle}
              </h4>
              <pre className="bg-[#F8FAFC] border border-emerald-200 rounded-2xl p-3.5 text-[11px] sm:text-xs font-mono text-[#1E293B] whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
                {modalReceiptLines.join('\n')}
              </pre>
            </div>
          )}

          {mode === 'incoming' && !isReadyForPrint && (
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-xs sm:text-sm text-[#0369A1] font-semibold flex items-start gap-2">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{copy.waitingSprinterBeforePrintNote}</span>
            </div>
          )}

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
            {mode === 'incoming' && isReadyForPrint && onPrintOrder && (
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
            {mode === 'history' && onReprintOrder && (
              <button
                type="button"
                disabled={printing}
                onClick={() => onReprintOrder(order)}
                className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
              >
                {printing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                {printing ? copy.printingBtn : copy.reprintReceiptBtn}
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
              {storeName} · {cleanOrderPrefix(copy.fallbackOrderPrefix)}{' '}
              {getOrderDisplayNumber(order, storeName)}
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
  const prepCopy = ORDERS_PREP_COPY[language] || ORDERS_PREP_COPY.id;
  const [activeQueueTab, setActiveQueueTab] = useState<'incoming' | 'preparing' | 'ready_for_pickup'>('incoming');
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

  const safeOrders = Array.isArray(orders) ? orders : [];
  const incomingTabOrders = safeOrders.filter((o) => (o.status || 'incoming') === 'incoming');
  const preparingTabOrders = safeOrders.filter((o) => o.status === 'preparing');
  const readyPrintTabOrders = safeOrders.filter((o) => o.status === 'ready_for_pickup');
  const displayedOrders =
    activeQueueTab === 'preparing'
      ? preparingTabOrders
      : activeQueueTab === 'ready_for_pickup'
        ? readyPrintTabOrders
        : incomingTabOrders;

  useEffect(() => {
    if (!focusReceiptNumber || safeOrders.length === 0) return;
    const match = safeOrders.find((o) => o.receiptNumber === focusReceiptNumber);
    if (match) {
      if (match.status === 'preparing') setActiveQueueTab('preparing');
      else if (match.status === 'ready_for_pickup') setActiveQueueTab('ready_for_pickup');
      else setActiveQueueTab('incoming');
      setReviewOrder(match);
      onFocusReceiptConsumed?.();
    }
  }, [focusReceiptNumber, onFocusReceiptConsumed, safeOrders]);

  useEffect(() => {
    if (!reviewOrder) return;
    const latest = safeOrders.find((o) => o.receiptNumber === reviewOrder.receiptNumber);
    if (latest && latest !== reviewOrder) {
      setReviewOrder(latest);
    }
  }, [safeOrders, reviewOrder]);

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
      onOrderPaymentUpdated?.(
        updatedOrder,
        copy.verifyPaymentOkMsg(getOrderDisplayNumber(updatedOrder, store.name))
      );
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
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
      onOrderPaymentUpdated?.(
        updatedOrder,
        copy.simulateWebhookOkMsg(getOrderDisplayNumber(updatedOrder, store.name))
      );
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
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
          copy.movedToHistoryMsg(tr(printRes.message), getOrderDisplayNumber(order, store.name))
        );
        return;
      }

      setFallbackState({
        order,
        reasonMessage: printRes.message,
        receiptLines: printRes.receiptLines,
      });
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
      });
    } finally {
      setPrintingReceipt(null);
    }
  };

  const handleFallbackBrowserPrint = async () => {
    if (!fallbackState) return;
    setCompletingFallback(true);
    try {
      const fallbackDisplayNum = getOrderDisplayNumber(fallbackState.order, store.name);
      triggerHiddenIframePrint(
        fallbackState.receiptLines,
        prepCopy.receiptTitle(fallbackDisplayNum)
      );
      await finalizeOrderPrinted(
        fallbackState.order,
        prepCopy.printerBrowserLabel,
        copy.browserPrintedMsg(fallbackDisplayNum)
      );
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
      });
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
        prepCopy.printerSimLabel,
        copy.simConfirmedMsg(getOrderDisplayNumber(fallbackState.order, store.name))
      );
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
      });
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
          {copy.refreshBtn(safeOrders.length)}
        </button>
      </div>

      {/* 3 Real-Time Synchronized Order Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#F8FAFC] border border-sky-100">
        <button
          type="button"
          onClick={() => setActiveQueueTab('incoming')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            activeQueueTab === 'incoming'
              ? 'bg-amber-500 text-white shadow-xs'
              : 'text-[#475569] hover:bg-white'
          }`}
        >
          <Inbox className="w-4 h-4 shrink-0" />
          <span>{copy.tabIncomingQueue(incomingTabOrders.length)}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueueTab('preparing')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            activeQueueTab === 'preparing'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'text-[#475569] hover:bg-white'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>{copy.tabPreparingQueue(preparingTabOrders.length)}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueueTab('ready_for_pickup')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            activeQueueTab === 'ready_for_pickup'
              ? 'bg-[#10B981] text-white shadow-xs'
              : 'text-[#475569] hover:bg-white'
          }`}
        >
          <Printer className="w-4 h-4 shrink-0" />
          <span>{copy.tabReadyPrintQueue(readyPrintTabOrders.length)}</span>
        </button>
      </div>

      {loading && safeOrders.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
          <p className="text-sm text-[#475569]">{copy.loadingIncoming}</p>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Package className="w-10 h-10 text-[#38BDF8] mx-auto" />
          <p className="font-display font-bold text-[#1E293B] text-base">
            {activeQueueTab === 'preparing'
              ? copy.emptyPreparingTitle
              : activeQueueTab === 'ready_for_pickup'
                ? copy.emptyReadyPrintTitle
                : copy.emptyIncomingTitle}
          </p>
          {activeQueueTab === 'incoming' && (
            <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
              {copy.emptyIncomingDesc.p1}
              <strong>{copy.emptyIncomingDesc.b1}</strong>
              {copy.emptyIncomingDesc.p2}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {displayedOrders.map((order) => {
            const safeItems = Array.isArray(order.items) ? order.items : [];
            const itemCount = safeItems.reduce((sum, it) => sum + (Number(it?.quantity) || 0), 0);
            const payMeta = getOrderPaymentMeta(order, copy);
            const prepMeta = getOrderPrepMeta(order, language);
            const feeAmount = Number(order.serviceFee ?? order.priorityFee ?? 0);
            const itemPreviewText =
              safeItems.length > 0
                ? `${safeItems
                    .slice(0, 3)
                    .map((it) =>
                      it.prepStatus === 'empty'
                        ? `${it.productName} ${prepCopy.itemEmptyParen}`
                        : `${it.productName}${it.quantity > 1 ? ` (${it.quantity}x)` : ''}`
                    )
                    .join(', ')}${
                    safeItems.length > 3
                      ? prepCopy.moreItemsCount(safeItems.length - 3)
                      : ''
                  }`
                : `${itemCount} ${copy.itemsUnit}`;
            return (
              <article
                key={order.receiptNumber}
                onClick={() => setReviewOrder(order)}
                className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-xs space-y-3 cursor-pointer transition-colors hover:border-sky-300 hover:bg-sky-50/30 ${
                  order.status === 'ready_for_pickup' ? 'border-emerald-300' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                    <span className="font-display font-extrabold text-[#1E293B]">
                      {cleanOrderPrefix(prepCopy.orderNumberPrefix)}{' '}
                      {getOrderDisplayNumber(order, store.name)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {format24HourTime(order.createdAt)}
                      {prepCopy.timeSuffix}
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
                    {prepMeta.emptyCount > 0 ? prepCopy.emptyItemsZero(prepMeta.emptyCount) : ''}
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

                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-slate-600 font-medium tabular-nums">
                    {prepCopy.subtotalShort}: {formatRupiah(order.subtotalAmount)}
                    {feeAmount > 0 ? ` + ${copy.serviceFeeLabel}: ${formatRupiah(feeAmount)}` : ''}{' '}
                    →{' '}
                    <strong className="text-[#1E293B]">
                      {prepCopy.totalShort}: {formatRupiah(order.totalAmount)}
                    </strong>
                  </p>

                  {/* NO external Cetak Struk button on list cards; clicking opens OrderDetailModal */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReviewOrder(order);
                    }}
                    className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                      order.status === 'ready_for_pickup'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-white border-slate-300 hover:bg-slate-50 text-[#1E293B]'
                    }`}
                  >
                    <Eye className="w-4 h-4 text-[#0284C7]" />
                    <span>
                      {order.status === 'ready_for_pickup'
                        ? copy.openDetailPrintBtn
                        : copy.reviewOrderBtn}
                    </span>
                  </button>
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
  const prepCopy = ORDERS_PREP_COPY[language] || ORDERS_PREP_COPY.id;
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
  const [reprinting, setReprinting] = useState(false);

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
      } catch (err: unknown) {
        onNotice?.({
          type: 'err',
          text: tr(toFriendlyErrorMessage(err, copy.loadHistoryErr)),
        });
      } finally {
        setLoading(false);
      }
    },
    [copy.loadHistoryErr, onNotice, staffToken, store.id, tr]
  );

  const handleReprintHistoryOrder = async (order: SalesOrderRecord) => {
    if (reprinting) return;
    setReprinting(true);
    try {
      const payload = salesOrderToReceiptPayload(order, store.name);
      const printRes = await connectAndPrintBluetoothReceipt(payload);
      if (printRes.ok && printRes.mode === 'bluetooth') {
        onNotice?.({
          type: 'ok',
          text: tr(printRes.message),
        });
        return;
      }
      const historyDisplayNum = getOrderDisplayNumber(order, store.name);
      const started = triggerHiddenIframePrint(
        printRes.receiptLines,
        prepCopy.receiptTitle(historyDisplayNum)
      );
      onNotice?.({
        type: started ? 'ok' : 'err',
        text: started
          ? copy.reprintBrowserOkMsg(historyDisplayNum)
          : tr(printRes.message || copy.prepPrintErr),
      });
    } catch (err: unknown) {
      onNotice?.({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.prepPrintErr)),
      });
    } finally {
      setReprinting(false);
    }
  };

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
                    <span className="font-mono">{getOrderDisplayNumber(order, store.name)}</span>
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
        printing={reprinting}
        onClose={() => setSelectedOrder(null)}
        onReprintOrder={handleReprintHistoryOrder}
      />
    </section>
  );
};
