import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Loader2,
  ShoppingBag,
  Sparkles,
  Store,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import { formatRupiah } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { toFriendlyErrorMessage } from '../services/apiClient';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import { subscribeStoreOrdersInFirestore } from '../services/firestoreSync';
import {
  CONSUMER_CANCEL_WINDOW_MS,
  formatCountdownMmSs,
  formatStopwatchDuration,
  getTrackedConsumerReceipts,
  hasSeenReadyNotification,
  markReadyNotificationSeen,
  playConsumerReadyChime,
} from '../storage/consumerTracker';
import {
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
} from '../services/notificationService';
import { cleanColonLabel, getOrderDisplayNumber } from '../utils/orderNumber';
import type { SalesOrderRecord, StorePublicInfo } from '../types';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';

interface ConsumerOrderTrackerSectionProps {
  storeId?: number;
  storeName?: string;
  storesList?: StorePublicInfo[];
  sessionId?: string;
  whatsappNumber?: string;
  focusReceiptNumber?: string;
  onOpenStore?: (storeId: number) => void;
  onOrderCancelled?: (order: SalesOrderRecord) => void;
  compact?: boolean;
  title?: string;
  showEmptyHint?: boolean;
}

interface OrderTrackerCopy {
  defaultTitle: string;
  storeFallback: (id: number) => string;
  notifReadyTitle: (receipt: string) => string;
  notifReadyBody: (store: string) => string;
  notifConfirmedTitle: (receipt: string) => string;
  notifConfirmedBody: (store: string, count: number, total: string) => string;
  notifPreparingTitle: (receipt: string) => string;
  notifPreparingBody: (sprinter: string | undefined, store: string) => string;
  notifPrintedTitle: (receipt: string) => string;
  notifPrintedBody: (store: string) => string;
  notifCancelledTitle: (receipt: string) => string;
  notifCancelledBody: (store: string) => string;
  cancelFailFallback: string;
  emptyHint: string;
  bannerReadyTitle: (receipt: string) => string;
  bannerReadyBody: (store: string, sprinter?: string) => string;
  closeReadyAria: string;
  ordersCountBadge: (count: number) => string;
  closeErrAria: string;
  statusReady: string;
  statusPrinted: string;
  statusCancelled: string;
  statusPreparing: (sprinter?: string) => string;
  statusIncoming: string;
  prepTimeLabel: string;
  processDurationLabel: string;
  emptyItemsWarning: (count: number) => string;
  summaryLine: (count: number, subtotal: string) => string;
  serviceFeeAddon: (fee: string) => string;
  totalLabel: string;
  cancelWindowLabel: (mmss: string) => string;
  cancelBtn: string;
  cancelConfirmAsk: (receipt: string, mmss: string) => string;
  cancelKeepBtn: string;
  cancellingBtn: string;
  cancelYesBtn: string;
  cancelExpiredNote: string;
  openCatalogBtn: string;
  showOrderNumberPre: string;
  showOrderNumberPost: string;
}

const ORDER_TRACKER_COPY: Record<AppLanguage, OrderTrackerCopy> = {
  id: {
    defaultTitle: 'Pantau Status Orderan Anda',
    storeFallback: (id) => `Toko #${id}`,
    notifReadyTitle: (receipt) => `Pesanan ${receipt} Siap Diambil!`,
    notifReadyBody: (store) => `Belanjaan Anda di ${store} sudah siap di Jalur Prioritas Duluin.`,
    notifConfirmedTitle: (receipt) => `Pesanan Dikonfirmasi ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} telah menerima pesanan Anda (${count} item · ${total}).`,
    notifPreparingTitle: (receipt) => `Pesanan ${receipt} Sedang Disiapkan`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Petugas toko'} di ${store} sedang menyiapkan barang belanja Anda.`,
    notifPrintedTitle: (receipt) => `Pesanan ${receipt} Selesai Diambil`,
    notifPrintedBody: (store) => `Terima kasih telah berbelanja di ${store} melalui Jalur Prioritas Duluin.`,
    notifCancelledTitle: (receipt) => `Orderan ${receipt} Dibatalkan`,
    notifCancelledBody: (store) => `Pesanan di ${store} telah dibatalkan.`,
    cancelFailFallback: 'Gagal membatalkan orderan. Batas waktu pembatalan mungkin sudah habis.',
    emptyHint: 'Belum ada pesanan aktif yang sedang dipantau.',
    bannerReadyTitle: (receipt) => `Pesanan ${receipt} Sudah Siap Diambil!`,
    bannerReadyBody: (store, sprinter) =>
      `Belanjaan Anda di ${store} selesai disiapkan${sprinter ? ` oleh ${sprinter}` : ''}. Silakan menuju Kasir Prioritas Duluin.`,
    closeReadyAria: 'Tutup notifikasi pesanan siap',
    ordersCountBadge: (count) => `${count} orderan`,
    closeErrAria: 'Tutup pesan error',
    statusReady: 'Siap Diambil di Kasir Prioritas Duluin',
    statusPrinted: 'Selesai Diproses Kasir',
    statusCancelled: 'Orderan Dibatalkan oleh Konsumen',
    statusPreparing: (sprinter) => `Sedang disiapkan oleh ${sprinter || 'Sprinter Toko'}...`,
    statusIncoming: 'Pesanan masuk · Menunggu Sprinter toko...',
    prepTimeLabel: 'Waktu Penyiapan',
    processDurationLabel: 'Durasi Proses',
    emptyItemsWarning: (count) => `${count} item stoknya kosong (otomatis dihitung Rp 0):`,
    summaryLine: (count, subtotal) => `${count} item · Subtotal ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Layanan ${fee}`,
    totalLabel: 'Total:',
    cancelWindowLabel: (mmss) => `Batas cancel order: ${mmss}`,
    cancelBtn: 'Cancel Orderan',
    cancelConfirmAsk: (receipt, mmss) => `Yakin ingin membatalkan pesanan ${receipt}? (Sisa waktu ${mmss})`,
    cancelKeepBtn: 'Tidak, Lanjut Pesan',
    cancellingBtn: 'Membatalkan...',
    cancelYesBtn: 'Ya, Batalkan Orderan',
    cancelExpiredNote: 'Batas pembatalan 2 menit telah berakhir · Pesanan sedang diproses toko.',
    openCatalogBtn: 'Buka Katalog Toko',
    showOrderNumberPre: 'Tunjukkan nomor order',
    showOrderNumberPost: 'ke kasir prioritas.',
  },
  en: {
    defaultTitle: 'Track Your Order Status',
    storeFallback: (id) => `Store #${id}`,
    notifReadyTitle: (receipt) => `Order ${receipt} Ready for Pickup!`,
    notifReadyBody: (store) => `Your order at ${store} is ready at the Duluin Priority Lane.`,
    notifConfirmedTitle: (receipt) => `Order Confirmed ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} received your order (${count} items · ${total}).`,
    notifPreparingTitle: (receipt) => `Preparing Order ${receipt}`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Store staff'} at ${store} is packing your items.`,
    notifPrintedTitle: (receipt) => `Order ${receipt} Completed`,
    notifPrintedBody: (store) => `Thank you for shopping at ${store} via Duluin Priority Lane.`,
    notifCancelledTitle: (receipt) => `Order ${receipt} Cancelled`,
    notifCancelledBody: (store) => `Your order at ${store} has been cancelled.`,
    cancelFailFallback: 'Failed to cancel order. The cancellation window may have expired.',
    emptyHint: 'No active orders currently tracked.',
    bannerReadyTitle: (receipt) => `Order ${receipt} Is Ready for Pickup!`,
    bannerReadyBody: (store, sprinter) =>
      `Your groceries at ${store} are packed${sprinter ? ` by ${sprinter}` : ''}. Please head to the Duluin Priority Cashier.`,
    closeReadyAria: 'Dismiss ready order notification',
    ordersCountBadge: (count) => `${count} orders`,
    closeErrAria: 'Close error message',
    statusReady: 'Ready for Pickup at Duluin Priority Cashier',
    statusPrinted: 'Completed by Cashier',
    statusCancelled: 'Order Cancelled by Consumer',
    statusPreparing: (sprinter) => `Being prepared by ${sprinter || 'Store Sprinter'}...`,
    statusIncoming: 'Order received · Waiting for Store Sprinter...',
    prepTimeLabel: 'Prep Time',
    processDurationLabel: 'Duration',
    emptyItemsWarning: (count) => `${count} item(s) out of stock (automatically billed Rp 0):`,
    summaryLine: (count, subtotal) => `${count} items · Subtotal ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Service Fee ${fee}`,
    totalLabel: 'Total:',
    cancelWindowLabel: (mmss) => `Cancel window: ${mmss}`,
    cancelBtn: 'Cancel Order',
    cancelConfirmAsk: (receipt, mmss) => `Cancel order ${receipt}? (Time left ${mmss})`,
    cancelKeepBtn: 'No, Keep Order',
    cancellingBtn: 'Cancelling...',
    cancelYesBtn: 'Yes, Cancel Order',
    cancelExpiredNote: '2-minute cancel window ended · Your order is being processed by the store.',
    openCatalogBtn: 'Open Store Catalog',
    showOrderNumberPre: 'Show order number',
    showOrderNumberPost: 'to the priority cashier.',
  },
  de: {
    defaultTitle: 'Bestellstatus verfolgen',
    storeFallback: (id) => `Geschäft #${id}`,
    notifReadyTitle: (receipt) => `Bestellung ${receipt} abholbereit!`,
    notifReadyBody: (store) => `Ihr Einkauf bei ${store} steht an der Duluin-Prioritätsspur bereit.`,
    notifConfirmedTitle: (receipt) => `Bestellung bestätigt ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} hat Ihre Bestellung erhalten (${count} Artikel · ${total}).`,
    notifPreparingTitle: (receipt) => `Bestellung ${receipt} wird vorbereitet`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Ein Mitarbeiter'} bei ${store} stellt Ihre Artikel zusammen.`,
    notifPrintedTitle: (receipt) => `Bestellung ${receipt} abgeschlossen`,
    notifPrintedBody: (store) => `Vielen Dank für Ihren Einkauf bei ${store} über die Duluin-Prioritätsspur.`,
    notifCancelledTitle: (receipt) => `Bestellung ${receipt} storniert`,
    notifCancelledBody: (store) => `Ihre Bestellung bei ${store} wurde storniert.`,
    cancelFailFallback: 'Bestellung konnte nicht storniert werden. Das Storno-Zeitfenster ist eventuell abgelaufen.',
    emptyHint: 'Derzeit werden keine aktiven Bestellungen verfolgt.',
    bannerReadyTitle: (receipt) => `Bestellung ${receipt} ist abholbereit!`,
    bannerReadyBody: (store, sprinter) =>
      `Ihr Einkauf bei ${store} wurde${sprinter ? ` von ${sprinter}` : ''} fertiggestellt. Bitte zur Duluin-Prioritätskasse gehen.`,
    closeReadyAria: 'Abholbenachrichtigung schließen',
    ordersCountBadge: (count) => `${count} Bestellungen`,
    closeErrAria: 'Fehlermeldung schließen',
    statusReady: 'Abholbereit an der Duluin-Prioritätskasse',
    statusPrinted: 'An der Kasse abgeschlossen',
    statusCancelled: 'Vom Kunden storniert',
    statusPreparing: (sprinter) => `Wird vorbereitet von ${sprinter || 'Shop-Sprinter'}...`,
    statusIncoming: 'Bestellung eingegangen · Warte auf Sprinter...',
    prepTimeLabel: 'Vorbereitungszeit',
    processDurationLabel: 'Dauer',
    emptyItemsWarning: (count) => `${count} Artikel nicht vorrätig (automatisch mit Rp 0 berechnet):`,
    summaryLine: (count, subtotal) => `${count} Artikel · Zwischensumme ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Servicegebühr ${fee}`,
    totalLabel: 'Gesamt:',
    cancelWindowLabel: (mmss) => `Storno-Frist: ${mmss}`,
    cancelBtn: 'Bestellung stornieren',
    cancelConfirmAsk: (receipt, mmss) => `Bestellung ${receipt} wirklich stornieren? (Restzeit ${mmss})`,
    cancelKeepBtn: 'Nein, behalten',
    cancellingBtn: 'Storniere...',
    cancelYesBtn: 'Ja, stornieren',
    cancelExpiredNote: '2-Minuten-Stornofrist abgelaufen · Bestellung wird bearbeitet.',
    openCatalogBtn: 'Shop-Katalog öffnen',
    showOrderNumberPre: 'Zeigen Sie die Bestellnummer',
    showOrderNumberPost: 'an der Prioritätskasse.',
  },
  vi: {
    defaultTitle: 'Theo dõi trạng thái đơn hàng',
    storeFallback: (id) => `Cửa hàng #${id}`,
    notifReadyTitle: (receipt) => `Đơn ${receipt} Đã Sẵn Sàng!`,
    notifReadyBody: (store) => `Đơn hàng của bạn tại ${store} đã sẵn sàng tại Làn Ưu Tiên Duluin.`,
    notifConfirmedTitle: (receipt) => `Đã xác nhận đơn ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} đã nhận đơn của bạn (${count} món · ${total}).`,
    notifPreparingTitle: (receipt) => `Đang chuẩn bị đơn ${receipt}`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Nhân viên'} tại ${store} đang soạn hàng giúp bạn.`,
    notifPrintedTitle: (receipt) => `Đơn ${receipt} Đã Hoàn Tất`,
    notifPrintedBody: (store) => `Cảm ơn bạn đã mua sắm tại ${store} qua Làn Ưu Tiên Duluin.`,
    notifCancelledTitle: (receipt) => `Đơn ${receipt} Đã Bị Hủy`,
    notifCancelledBody: (store) => `Đơn hàng tại ${store} đã được hủy.`,
    cancelFailFallback: 'Không thể hủy đơn hàng. Có thể thời gian cho phép hủy đã hết.',
    emptyHint: 'Chưa có đơn hàng đang hoạt động nào được theo dõi.',
    bannerReadyTitle: (receipt) => `Đơn hàng ${receipt} Đã Sẵn Sàng Nhận!`,
    bannerReadyBody: (store, sprinter) =>
      `Hàng hóa của bạn tại ${store} đã được soạn xong${sprinter ? ` bởi ${sprinter}` : ''}. Vui lòng đến Quầy Ưu Tiên Duluin.`,
    closeReadyAria: 'Đóng thông báo đơn sẵn sàng',
    ordersCountBadge: (count) => `${count} đơn`,
    closeErrAria: 'Đóng thông báo lỗi',
    statusReady: 'Sẵn sàng nhận tại Quầy Ưu Tiên Duluin',
    statusPrinted: 'Thu ngân đã xử lý xong',
    statusCancelled: 'Đơn đã bị khách hàng hủy',
    statusPreparing: (sprinter) => `Đang được soạn bởi ${sprinter || 'Sprinter cửa hàng'}...`,
    statusIncoming: 'Đã tiếp nhận đơn · Đang chờ Sprinter...',
    prepTimeLabel: 'Thời gian soạn',
    processDurationLabel: 'Thời gian xử lý',
    emptyItemsWarning: (count) => `${count} sản phẩm hết hàng (tự động tính Rp 0):`,
    summaryLine: (count, subtotal) => `${count} món · Tạm tính ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Phí dịch vụ ${fee}`,
    totalLabel: 'Tổng:',
    cancelWindowLabel: (mmss) => `Thời hạn hủy đơn: ${mmss}`,
    cancelBtn: 'Hủy đơn hàng',
    cancelConfirmAsk: (receipt, mmss) => `Bạn chắc chắn muốn hủy đơn ${receipt}? (Còn lại ${mmss})`,
    cancelKeepBtn: 'Không, tiếp tục đặt',
    cancellingBtn: 'Đang hủy...',
    cancelYesBtn: 'Có, Hủy đơn này',
    cancelExpiredNote: 'Đã hết 2 phút hủy đơn · Cửa hàng đang tiến hành xử lý đơn của bạn.',
    openCatalogBtn: 'Mở danh mục cửa hàng',
    showOrderNumberPre: 'Xuất trình mã đơn hàng',
    showOrderNumberPost: 'tại quầy ưu tiên.',
  },
  tl: {
    defaultTitle: 'Subaybayan ang Status ng Order',
    storeFallback: (id) => `Tindahan #${id}`,
    notifReadyTitle: (receipt) => `Handa na ang Order ${receipt}!`,
    notifReadyBody: (store) => `Handa na ang pinamili mo sa ${store} sa Duluin Priority Lane.`,
    notifConfirmedTitle: (receipt) => `Nakumpirma ang Order ${receipt}`,
    notifConfirmedBody: (store, count, total) => `Natanggap ng ${store} ang iyong order (${count} item · ${total}).`,
    notifPreparingTitle: (receipt) => `Inihahanda ang Order ${receipt}`,
    notifPreparingBody: (sprinter, store) => `Inihahanda ni ${sprinter || 'Staff ng tindahan'} sa ${store} ang iyong mga pinamili.`,
    notifPrintedTitle: (receipt) => `Tapos na ang Order ${receipt}`,
    notifPrintedBody: (store) => `Salamat sa pamimili sa ${store} gamit ang Duluin Priority Lane.`,
    notifCancelledTitle: (receipt) => `Kinansela ang Order ${receipt}`,
    notifCancelledBody: (store) => `Nakansela ang iyong order sa ${store}.`,
    cancelFailFallback: 'Nabigong kanselahin ang order. Maaaring tapos na ang oras ng pagkansela.',
    emptyHint: 'Wala pang aktibong order na sinusubaybayan.',
    bannerReadyTitle: (receipt) => `Handa nang Kunin ang Order ${receipt}!`,
    bannerReadyBody: (store, sprinter) =>
      `Tapos nang ihanda ang pinamili mo sa ${store}${sprinter ? ` ni ${sprinter}` : ''}. Magtungo sa Duluin Priority Cashier.`,
    closeReadyAria: 'Isara ang abiso ng handang order',
    ordersCountBadge: (count) => `${count} order`,
    closeErrAria: 'Isara ang mensahe ng error',
    statusReady: 'Handa nang Kunin sa Duluin Priority Cashier',
    statusPrinted: 'Natapos na sa Cashier',
    statusCancelled: 'Kinansela ng Mamimili ang Order',
    statusPreparing: (sprinter) => `Inihahanda ni ${sprinter || 'Sprinter ng Tindahan'}...`,
    statusIncoming: 'Pumasok ang order · Naghihintay ng Sprinter...',
    prepTimeLabel: 'Oras ng Paghanda',
    processDurationLabel: 'Tagal ng Proseso',
    emptyItemsWarning: (count) => `${count} item ang ubos na (awtomatikong Rp 0):`,
    summaryLine: (count, subtotal) => `${count} item · Subtotal ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Serbisyo ${fee}`,
    totalLabel: 'Kabuuan:',
    cancelWindowLabel: (mmss) => `Oras para mag-cancel: ${mmss}`,
    cancelBtn: 'I-cancel ang Order',
    cancelConfirmAsk: (receipt, mmss) => `Sigurado ka bang ikakansela ang order ${receipt}? (Natitirang oras ${mmss})`,
    cancelKeepBtn: 'Hindi, Ituloy',
    cancellingBtn: 'Kinakansela...',
    cancelYesBtn: 'Oo, I-cancel',
    cancelExpiredNote: 'Tapos na ang 2-minutong palugit · Pinoproseso na ng tindahan ang order.',
    openCatalogBtn: 'Buksan ang Katalogo',
    showOrderNumberPre: 'Ipakita ang order number',
    showOrderNumberPost: 'sa priority cashier.',
  },
  ko: {
    defaultTitle: '주문 상태 실시간 확인',
    storeFallback: (id) => `매장 #${id}`,
    notifReadyTitle: (receipt) => `주문 ${receipt} 픽업 준비 완료!`,
    notifReadyBody: (store) => `${store}에서 주문하신 상품이 Duluin 우선 패스트트랙에 준비되었습니다.`,
    notifConfirmedTitle: (receipt) => `주문 확인 완료 ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store}에서 주문을 접수했습니다 (${count}개 품목 · ${total}).`,
    notifPreparingTitle: (receipt) => `주문 ${receipt} 준비 중`,
    notifPreparingBody: (sprinter, store) => `${store}의 ${sprinter || '담당 직원'}님이 상품을 준비하고 있습니다.`,
    notifPrintedTitle: (receipt) => `주문 ${receipt} 수령 완료`,
    notifPrintedBody: (store) => `Duluin 우선 패스트트랙으로 ${store}를 이용해 주셔서 감사합니다.`,
    notifCancelledTitle: (receipt) => `주문 ${receipt} 취소됨`,
    notifCancelledBody: (store) => `${store} 주문이 취소되었습니다.`,
    cancelFailFallback: '주문을 취소하지 못했습니다. 취소 가능 시간이 지났을 수 있습니다.',
    emptyHint: '현재 추적 중인 진행 주문이 없습니다.',
    bannerReadyTitle: (receipt) => `주문 ${receipt} 픽업 준비가 완료되었습니다!`,
    bannerReadyBody: (store, sprinter) =>
      `${store}에서 주문하신 상품이${sprinter ? ` ${sprinter}님에 의해` : ''} 준비 완료되었습니다. Duluin 우선 계산대로 이동해 주세요.`,
    closeReadyAria: '준비 완료 알림 닫기',
    ordersCountBadge: (count) => `주문 ${count}건`,
    closeErrAria: '오류 메시지 닫기',
    statusReady: 'Duluin 우선 계산대에서 픽업 가능',
    statusPrinted: '계산대 처리 완료',
    statusCancelled: '소비자가 주문을 취소함',
    statusPreparing: (sprinter) => `${sprinter || '매장 스프린터'}님이 상품 준비 중...`,
    statusIncoming: '주문 접수 · 매장 스프린터 배정 대기 중...',
    prepTimeLabel: '준비 시간',
    processDurationLabel: '처리 시간',
    emptyItemsWarning: (count) => `품절 상품 ${count}개 (자동으로 Rp 0 처리됨):`,
    summaryLine: (count, subtotal) => `${count}개 품목 · 소계 ${subtotal}`,
    serviceFeeAddon: (fee) => ` + 이용료 ${fee}`,
    totalLabel: '합계:',
    cancelWindowLabel: (mmss) => `취소 가능 남은 시간: ${mmss}`,
    cancelBtn: '주문 취소',
    cancelConfirmAsk: (receipt, mmss) => `주문 ${receipt}을(를) 취소하시겠습니까? (남은 시간 ${mmss})`,
    cancelKeepBtn: '아니요, 유지하기',
    cancellingBtn: '취소 중...',
    cancelYesBtn: '네, 주문 취소',
    cancelExpiredNote: '2분 취소 가능 시간이 종료되었습니다 · 매장에서 주문을 처리 중입니다.',
    openCatalogBtn: '매장 카탈로그 열기',
    showOrderNumberPre: '우선 계산대에 주문번호',
    showOrderNumberPost: '를 보여주세요.',
  },
  ja: {
    defaultTitle: 'ご注文状況の追跡',
    storeFallback: (id) => `店舗 #${id}`,
    notifReadyTitle: (receipt) => `注文 ${receipt} のお渡し準備完了！`,
    notifReadyBody: (store) => `${store}のご注文商品がDuluin優先レーンに準備できました。`,
    notifConfirmedTitle: (receipt) => `注文確認完了 ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store}がご注文を受け付けました（${count}点・${total}）。`,
    notifPreparingTitle: (receipt) => `注文 ${receipt} を準備中`,
    notifPreparingBody: (sprinter, store) => `${store}の${sprinter || '店舗スタッフ'}が商品をピッキング中です。`,
    notifPrintedTitle: (receipt) => `注文 ${receipt} お受け取り完了`,
    notifPrintedBody: (store) => `Duluin優先レーンで${store}をご利用いただきありがとうございました。`,
    notifCancelledTitle: (receipt) => `注文 ${receipt} キャンセル済み`,
    notifCancelledBody: (store) => `${store}のご注文はキャンセルされました。`,
    cancelFailFallback: '注文をキャンセルできませんでした。キャンセル期限が過ぎている可能性があります。',
    emptyHint: '現在追跡中の有効なご注文はありません。',
    bannerReadyTitle: (receipt) => `注文 ${receipt} の準備が完了しました！`,
    bannerReadyBody: (store, sprinter) =>
      `${store}での商品が${sprinter ? `${sprinter}により` : ''}用意できました。Duluin優先レジへお越しください。`,
    closeReadyAria: '準備完了通知を閉じる',
    ordersCountBadge: (count) => `${count}件の注文`,
    closeErrAria: 'エラーメッセージを閉じる',
    statusReady: 'Duluin優先レジにてお渡し可能',
    statusPrinted: 'レジ会計処理済み',
    statusCancelled: 'お客様によりキャンセルされました',
    statusPreparing: (sprinter) => `${sprinter || '店舗スプリンター'}が準備中です...`,
    statusIncoming: '注文受付済み · スプリンター待機中...',
    prepTimeLabel: '準備時間',
    processDurationLabel: '所要時間',
    emptyItemsWarning: (count) => `在庫切れ商品 ${count}点（自動的に Rp 0 へ調整済み）：`,
    summaryLine: (count, subtotal) => `${count}点 · 小計 ${subtotal}`,
    serviceFeeAddon: (fee) => ` + サービス料 ${fee}`,
    totalLabel: '合計:',
    cancelWindowLabel: (mmss) => `キャンセル可能残り時間: ${mmss}`,
    cancelBtn: '注文をキャンセル',
    cancelConfirmAsk: (receipt, mmss) => `注文 ${receipt} をキャンセルしてもよろしいですか？（残り ${mmss}）`,
    cancelKeepBtn: 'いいえ、注文を続ける',
    cancellingBtn: 'キャンセル中...',
    cancelYesBtn: 'はい、キャンセルする',
    cancelExpiredNote: '2分間のキャンセル期限が終了しました · 店舗で準備を進めています。',
    openCatalogBtn: '店舗カタログを開く',
    showOrderNumberPre: '優先レジにて注文番号',
    showOrderNumberPost: 'をご提示ください。',
  },
  ar: {
    defaultTitle: 'تتبع حالة طلبك',
    storeFallback: (id) => `متجر #${id}`,
    notifReadyTitle: (receipt) => `الطلب ${receipt} جاهز للاستلام!`,
    notifReadyBody: (store) => `مشترياتك في ${store} أصبحت جاهزة في مسار الأولوية Duluin.`,
    notifConfirmedTitle: (receipt) => `تم تأكيد الطلب ${receipt}`,
    notifConfirmedBody: (store, count, total) => `استلم ${store} طلبك (${count} عناصر · ${total}).`,
    notifPreparingTitle: (receipt) => `جارٍ تجهيز الطلب ${receipt}`,
    notifPreparingBody: (sprinter, store) => `يقوم ${sprinter || 'موظف المتجر'} في ${store} بتجهيز مشترياتك.`,
    notifPrintedTitle: (receipt) => `تم استلام الطلب ${receipt}`,
    notifPrintedBody: (store) => `شكرًا لتسوقك في ${store} عبر مسار الأولوية Duluin.`,
    notifCancelledTitle: (receipt) => `تم إلغاء الطلب ${receipt}`,
    notifCancelledBody: (store) => `تم إلغاء طلبك في ${store}.`,
    cancelFailFallback: 'تعذر إلغاء الطلب. قد يكون وقت الإلغاء المتاح قد انتهى.',
    emptyHint: 'لا توجد طلبات نشطة قيد التتبع حاليًا.',
    bannerReadyTitle: (receipt) => `الطلب ${receipt} جاهز الآن للاستلام!`,
    bannerReadyBody: (store, sprinter) =>
      `تم تجهيز مشترياتك في ${store}${sprinter ? ` بواسطة ${sprinter}` : ''}. يرجى التوجه إلى كاشير الأولوية Duluin.`,
    closeReadyAria: 'إغلاق إشعار جاهزية الطلب',
    ordersCountBadge: (count) => `${count} طلبات`,
    closeErrAria: 'إغلاق رسالة الخطأ',
    statusReady: 'جاهز للاستلام من كاشير الأولوية Duluin',
    statusPrinted: 'تمت المعالجة عند الكاشير',
    statusCancelled: 'تم إلغاء الطلب من قبل المستهلك',
    statusPreparing: (sprinter) => `قيد التجهيز بواسطة ${sprinter || 'مُجهّز المتجر'}...`,
    statusIncoming: 'تم استلام الطلب · بانتظار المُجهّز...',
    prepTimeLabel: 'وقت التجهيز',
    processDurationLabel: 'المدة',
    emptyItemsWarning: (count) => `${count} منتجات نفد مخزونها (تم احتسابها Rp 0 تلقائيًا):`,
    summaryLine: (count, subtotal) => `${count} عناصر · المجموع الفرعي ${subtotal}`,
    serviceFeeAddon: (fee) => ` + رسوم الخدمة ${fee}`,
    totalLabel: 'الإجمالي:',
    cancelWindowLabel: (mmss) => `مهلة الإلغاء: ${mmss}`,
    cancelBtn: 'إلغاء الطلب',
    cancelConfirmAsk: (receipt, mmss) => `هل أنت متأكد من إلغاء الطلب ${receipt}؟ (الوقت المتبقي ${mmss})`,
    cancelKeepBtn: 'لا، متابعة الطلب',
    cancellingBtn: 'جارٍ الإلغاء...',
    cancelYesBtn: 'نعم، إلغاء الطلب',
    cancelExpiredNote: 'انتهت مهلة الإلغاء البالغة دقيقتين · المتجر يعالج طلبك حاليًا.',
    openCatalogBtn: 'فتح كتالوج المتجر',
    showOrderNumberPre: 'أبرز رقم الطلب',
    showOrderNumberPost: 'لكاشير الأولوية.',
  },
  zh: {
    defaultTitle: '实时追踪您的订单状态',
    storeFallback: (id) => `门店 #${id}`,
    notifReadyTitle: (receipt) => `订单 ${receipt} 已备货完成！`,
    notifReadyBody: (store) => `您在 ${store} 的订单已在 Duluin 优先通道准备就绪。`,
    notifConfirmedTitle: (receipt) => `订单已确认 ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} 已收到您的订单（共 ${count} 件 · ${total}）。`,
    notifPreparingTitle: (receipt) => `正在准备订单 ${receipt}`,
    notifPreparingBody: (sprinter, store) => `${store} 的 ${sprinter || '店员'} 正在为您拣货备货。`,
    notifPrintedTitle: (receipt) => `订单 ${receipt} 已完成取货`,
    notifPrintedBody: (store) => `感谢您通过 Duluin 优先通道在 ${store} 购物。`,
    notifCancelledTitle: (receipt) => `订单 ${receipt} 已取消`,
    notifCancelledBody: (store) => `您在 ${store} 的订单已取消。`,
    cancelFailFallback: '取消订单失败，可能已超过可取消时限。',
    emptyHint: '当前暂无正在追踪的进行中订单。',
    bannerReadyTitle: (receipt) => `订单 ${receipt} 已可前往取货！`,
    bannerReadyBody: (store, sprinter) =>
      `您在 ${store} 的商品已${sprinter ? `由 ${sprinter} ` : ''}备齐，请前往 Duluin 优先收银台取货。`,
    closeReadyAria: '关闭取货提醒',
    ordersCountBadge: (count) => `${count} 笔订单`,
    closeErrAria: '关闭错误提示',
    statusReady: '请在 Duluin 优先收银台取货',
    statusPrinted: '收银台已完成结算',
    statusCancelled: '顾客已取消订单',
    statusPreparing: (sprinter) => `正在由 ${sprinter || '门店备货员'} 备货中...`,
    statusIncoming: '已接单 · 等待门店备货员处理...',
    prepTimeLabel: '备货用时',
    processDurationLabel: '处理耗时',
    emptyItemsWarning: (count) => `${count} 件商品暂时缺货（已自动按 Rp 0 计价）：`,
    summaryLine: (count, subtotal) => `共 ${count} 件商品 · 小计 ${subtotal}`,
    serviceFeeAddon: (fee) => ` + 服务费 ${fee}`,
    totalLabel: '合计：',
    cancelWindowLabel: (mmss) => `可取消倒计时：${mmss}`,
    cancelBtn: '取消订单',
    cancelConfirmAsk: (receipt, mmss) => `确定要取消订单 ${receipt} 吗？（剩余 ${mmss}）`,
    cancelKeepBtn: '不，继续下单',
    cancellingBtn: '正在取消...',
    cancelYesBtn: '确认取消订单',
    cancelExpiredNote: '2 分钟可取消期限已过 · 门店正在全力为您处理订单。',
    openCatalogBtn: '打开门店目录',
    showOrderNumberPre: '请向优先收银台出示订单号',
    showOrderNumberPost: '。',
  },
  pt: {
    defaultTitle: 'Acompanhar o Estado do Pedido',
    storeFallback: (id) => `Loja #${id}`,
    notifReadyTitle: (receipt) => `Pedido ${receipt} Pronto para Levantamento!`,
    notifReadyBody: (store) => `As suas compras em ${store} estão prontas na Via Prioritária Duluin.`,
    notifConfirmedTitle: (receipt) => `Pedido Confirmado ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} recebeu o seu pedido (${count} itens · ${total}).`,
    notifPreparingTitle: (receipt) => `A Preparar Pedido ${receipt}`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Equipa'} em ${store} está a preparar os seus artigos.`,
    notifPrintedTitle: (receipt) => `Pedido ${receipt} Concluído`,
    notifPrintedBody: (store) => `Obrigado por comprar em ${store} pela Via Prioritária Duluin.`,
    notifCancelledTitle: (receipt) => `Pedido ${receipt} Cancelado`,
    notifCancelledBody: (store) => `O seu pedido em ${store} foi cancelado.`,
    cancelFailFallback: 'Falha ao cancelar o pedido. O prazo de cancelamento pode ter terminado.',
    emptyHint: 'Ainda não existem pedidos ativos em acompanhamento.',
    bannerReadyTitle: (receipt) => `Pedido ${receipt} Já Está Pronto!`,
    bannerReadyBody: (store, sprinter) =>
      `As suas compras em ${store} foram preparadas${sprinter ? ` por ${sprinter}` : ''}. Dirija-se à Caixa Prioritária Duluin.`,
    closeReadyAria: 'Fechar aviso de pedido pronto',
    ordersCountBadge: (count) => `${count} pedidos`,
    closeErrAria: 'Fechar mensagem de erro',
    statusReady: 'Pronto na Caixa Prioritária Duluin',
    statusPrinted: 'Concluído pela Caixa',
    statusCancelled: 'Pedido Cancelado pelo Consumidor',
    statusPreparing: (sprinter) => `Em preparação por ${sprinter || 'Sprinter da Loja'}...`,
    statusIncoming: 'Pedido recebido · A aguardar Sprinter...',
    prepTimeLabel: 'Tempo de Preparação',
    processDurationLabel: 'Duração',
    emptyItemsWarning: (count) => `${count} item(ns) esgotado(s) (calculado em Rp 0):`,
    summaryLine: (count, subtotal) => `${count} itens · Subtotal ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Serviço ${fee}`,
    totalLabel: 'Total:',
    cancelWindowLabel: (mmss) => `Prazo para cancelar: ${mmss}`,
    cancelBtn: 'Cancelar Pedido',
    cancelConfirmAsk: (receipt, mmss) => `Tem a certeza que deseja cancelar ${receipt}? (Resta ${mmss})`,
    cancelKeepBtn: 'Não, Manter Pedido',
    cancellingBtn: 'A cancelar...',
    cancelYesBtn: 'Sim, Cancelar',
    cancelExpiredNote: 'O prazo de 2 minutos terminou · A loja está a processar o seu pedido.',
    openCatalogBtn: 'Abrir Catálogo da Loja',
    showOrderNumberPre: 'Mostre o número do pedido',
    showOrderNumberPost: 'na caixa prioritária.',
  },
  ms: {
    defaultTitle: 'Pantau Status Pesanan Anda',
    storeFallback: (id) => `Kedai #${id}`,
    notifReadyTitle: (receipt) => `Pesanan ${receipt} Sedia Diambil!`,
    notifReadyBody: (store) => `Barang belanja anda di ${store} sudah sedia di Laluan Keutamaan Duluin.`,
    notifConfirmedTitle: (receipt) => `Pesanan Disahkan ${receipt}`,
    notifConfirmedBody: (store, count, total) => `${store} telah menerima pesanan anda (${count} item · ${total}).`,
    notifPreparingTitle: (receipt) => `Pesanan ${receipt} Sedang Disediakan`,
    notifPreparingBody: (sprinter, store) => `${sprinter || 'Petugas kedai'} di ${store} sedang menyediakan barang anda.`,
    notifPrintedTitle: (receipt) => `Pesanan ${receipt} Selesai Diambil`,
    notifPrintedBody: (store) => `Terima kasih kerana membeli-belah di ${store} melalui Laluan Keutamaan Duluin.`,
    notifCancelledTitle: (receipt) => `Pesanan ${receipt} Dibatalkan`,
    notifCancelledBody: (store) => `Pesanan di ${store} telah dibatalkan.`,
    cancelFailFallback: 'Gagal membatalkan pesanan. Tempoh had pembatalan mungkin sudah tamat.',
    emptyHint: 'Belum ada pesanan aktif yang sedang dipantau.',
    bannerReadyTitle: (receipt) => `Pesanan ${receipt} Sudah Sedia Diambil!`,
    bannerReadyBody: (store, sprinter) =>
      `Barang anda di ${store} telah siap disediakan${sprinter ? ` oleh ${sprinter}` : ''}. Sila ke Kaunter Keutamaan Duluin.`,
    closeReadyAria: 'Tutup notifikasi pesanan sedia',
    ordersCountBadge: (count) => `${count} pesanan`,
    closeErrAria: 'Tutup mesej ralat',
    statusReady: 'Sedia Diambil di Kaunter Keutamaan Duluin',
    statusPrinted: 'Selesai Diproses Juruwang',
    statusCancelled: 'Pesanan Dibatalkan oleh Pelanggan',
    statusPreparing: (sprinter) => `Sedang disediakan oleh ${sprinter || 'Sprinter Kedai'}...`,
    statusIncoming: 'Pesanan masuk · Menunggu Sprinter kedai...',
    prepTimeLabel: 'Masa Penyediaan',
    processDurationLabel: 'Tempoh Proses',
    emptyItemsWarning: (count) => `${count} item kehabisan stok (automatik dikira Rp 0):`,
    summaryLine: (count, subtotal) => `${count} item · Subjumlah ${subtotal}`,
    serviceFeeAddon: (fee) => ` + Caj Layanan ${fee}`,
    totalLabel: 'Jumlah:',
    cancelWindowLabel: (mmss) => `Had batal pesanan: ${mmss}`,
    cancelBtn: 'Batal Pesanan',
    cancelConfirmAsk: (receipt, mmss) => `Pasti mahu batalkan pesanan ${receipt}? (Baki masa ${mmss})`,
    cancelKeepBtn: 'Tidak, Teruskan Pesanan',
    cancellingBtn: 'Membatalkan...',
    cancelYesBtn: 'Ya, Batalkan Pesanan',
    cancelExpiredNote: 'Had pembatalan 2 minit telah tamat · Pesanan sedang diproses oleh kedai.',
    openCatalogBtn: 'Buka Katalog Kedai',
    showOrderNumberPre: 'Tunjukkan nombor pesanan',
    showOrderNumberPost: 'kepada juruwang keutamaan.',
  },
};

export const ConsumerOrderTrackerSection: React.FC<ConsumerOrderTrackerSectionProps> = ({
  storeId,
  storeName,
  storesList = [],
  sessionId,
  whatsappNumber,
  focusReceiptNumber,
  onOpenStore,
  onOrderCancelled,
  compact = false,
  title,
  showEmptyHint = false,
}) => {
  const { language } = useI18n();
  const copy = ORDER_TRACKER_COPY[language] || ORDER_TRACKER_COPY.en;
  const copyRef = useRef(copy);
  copyRef.current = copy;

  const resolvedTitle = title || copy.defaultTitle;

  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancelReceipt, setConfirmCancelReceipt] = useState<string | null>(null);
  const [cancellingReceipt, setCancellingReceipt] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [readyBanners, setReadyBanners] = useState<SalesOrderRecord[]>([]);
  const prevStatusMapRef = React.useRef<Map<string, string>>(new Map());
  const statusHydratedRef = React.useRef(false);
  const hasLoadedOnceRef = React.useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const trackedReceiptsMeta = useMemo(() => {
    void orders.length;
    return getTrackedConsumerReceipts();
  }, [orders.length, focusReceiptNumber, storeId]);

  const resolveOrderStoreName = useCallback(
    (ord: SalesOrderRecord): string => {
      if (storeId && ord.storeId === storeId && storeName) return storeName;
      const fromList = storesList.find((s) => s.id === ord.storeId);
      if (fromList) return fromList.name;
      const fromMeta = trackedReceiptsMeta.find((t) => t.receiptNumber === ord.receiptNumber);
      if (fromMeta?.storeName) return fromMeta.storeName;
      return copyRef.current.storeFallback(ord.storeId);
    },
    [storeId, storeName, storesList, trackedReceiptsMeta]
  );

  const loadTrackedOrders = useCallback(async () => {
    const tracked = getTrackedConsumerReceipts();
    const scopedReceipts = tracked
      .filter((entry) => (!storeId ? true : entry.storeId === storeId))
      .map((entry) => entry.receiptNumber);

    if (focusReceiptNumber && !scopedReceipts.includes(focusReceiptNumber)) {
      scopedReceipts.unshift(focusReceiptNumber);
    }

    if (scopedReceipts.length === 0 && !sessionId && !whatsappNumber) {
      setOrders([]);
      return;
    }

    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    }
    try {
      const list = await dataRepository.listConsumerTrackedOrders({
        storeId,
        sessionId,
        whatsappNumber,
        receiptNumbers: scopedReceipts,
      });

      const relevant = list.filter((ord) => {
        if (focusReceiptNumber && ord.receiptNumber === focusReceiptNumber) return true;
        if (ord.status === 'printed') {
          const finishedMs = Date.parse(ord.printedAt || ord.createdAt);
          return !Number.isNaN(finishedMs) && Date.now() - finishedMs < 15 * 60 * 1000;
        }
        if (ord.status === 'cancelled') {
          const cancelledMs = Date.parse(ord.cancelledAt || ord.createdAt);
          return !Number.isNaN(cancelledMs) && Date.now() - cancelledMs < 15 * 60 * 1000;
        }
        return true;
      });

      relevant.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      setOrders(relevant.slice(0, focusReceiptNumber ? 3 : 4));
      hasLoadedOnceRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [focusReceiptNumber, sessionId, storeId, whatsappNumber]);

  useEffect(() => {
    void loadTrackedOrders();
  }, [loadTrackedOrders]);

  const watchedStoreIdsKey = useMemo(() => {
    const ids = new Set<number>();
    if (storeId && storeId > 0) ids.add(storeId);
    for (const item of trackedReceiptsMeta.slice(0, 3)) {
      if (item.storeId > 0) ids.add(item.storeId);
    }
    for (const ord of orders.slice(0, 3)) {
      if (ord.storeId > 0) ids.add(ord.storeId);
    }
    return Array.from(ids)
      .sort((a, b) => a - b)
      .join(',');
  }, [orders, storeId, trackedReceiptsMeta]);

  useEffect(() => {
    const onLocalSync = (event: Event) => {
      const detail = (event as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.topic === 'orders') {
        void loadTrackedOrders();
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    const storeIds = watchedStoreIdsKey
      .split(',')
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0);

    const unsubs: Array<() => void> = [];
    for (const sid of storeIds) {
      unsubs.push(
        subscribeToStoreEvents(sid, (ev) => {
          if (ev.topic === 'orders') {
            void loadTrackedOrders();
          }
        })
      );
      if (isFirebaseConfigured) {
        unsubs.push(
          subscribeStoreOrdersInFirestore(sid, () => {
            void loadTrackedOrders();
          })
        );
      }
    }

    const pollTimer = window.setInterval(() => {
      void loadTrackedOrders();
    }, 5000);

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      for (const unsub of unsubs) unsub();
      window.clearInterval(pollTimer);
    };
  }, [loadTrackedOrders, watchedStoreIdsKey]);

  // Trigger prominent ready notification + chime & OS system notification on order status changes
  useEffect(() => {
    if (orders.length === 0) return;

    void syncPushSubscriptionWithServer({
      role: 'consumer',
      storeId,
      phone: whatsappNumber,
      trackedReceipts: orders.map((o) => o.receiptNumber),
    });

    const c = copyRef.current;

    const newlyReady = orders.filter(
      (ord) => ord.status === 'ready_for_pickup' && !hasSeenReadyNotification(ord.receiptNumber)
    );
    if (newlyReady.length > 0) {
      for (const ord of newlyReady) {
        markReadyNotificationSeen(ord.receiptNumber);
        const sName = resolveOrderStoreName(ord);
        const ordLabel = getOrderDisplayNumber(ord, sName);
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-ready_for_pickup`,
          title: c.notifReadyTitle(ordLabel).replace(/#\s*(?=\S)/g, ''),
          body: c.notifReadyBody(sName),
          tag: `duluin-ready-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'ready_for_pickup',
          },
        });
      }
      playConsumerReadyChime();
      setReadyBanners((prev) => {
        const existingIds = new Set(prev.map((p) => p.receiptNumber));
        const added = newlyReady.filter((n) => !existingIds.has(n.receiptNumber));
        return added.length > 0 ? [...added, ...prev] : prev;
      });
    }

    const map = prevStatusMapRef.current;
    if (!statusHydratedRef.current) {
      for (const ord of orders) {
        map.set(ord.receiptNumber, ord.status || 'incoming');
      }
      statusHydratedRef.current = true;
      return;
    }

    for (const ord of orders) {
      const currStatus = ord.status || 'incoming';
      const prevStatus = map.get(ord.receiptNumber);
      if (prevStatus === currStatus) continue;
      map.set(ord.receiptNumber, currStatus);

      const sName = resolveOrderStoreName(ord);
      const ordLabel = getOrderDisplayNumber(ord, sName);
      if (currStatus === 'incoming' && !prevStatus) {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-incoming`,
          title: c.notifConfirmedTitle(ordLabel).replace(/#\s*(?=\S)/g, ''),
          body: c.notifConfirmedBody(
            sName,
            ord.items.length,
            formatRupiah(Number(ord.totalAmount) || 0)
          ),
          tag: `duluin-confirmed-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'incoming',
          },
        });
      } else if (currStatus === 'preparing') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-preparing`,
          title: c.notifPreparingTitle(ordLabel).replace(/#\s*(?=\S)/g, ''),
          body: c.notifPreparingBody(ord.assignedSprinterName ?? undefined, sName),
          tag: `duluin-preparing-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'preparing',
          },
        });
      } else if (currStatus === 'printed') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-printed`,
          title: c.notifPrintedTitle(ordLabel).replace(/#\s*(?=\S)/g, ''),
          body: c.notifPrintedBody(sName),
          tag: `duluin-printed-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'printed',
          },
        });
      } else if (currStatus === 'cancelled') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-cancelled`,
          title: c.notifCancelledTitle(ordLabel).replace(/#\s*(?=\S)/g, ''),
          body: c.notifCancelledBody(sName),
          tag: `duluin-cancelled-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'cancelled',
          },
        });
      }
    }
  }, [orders, resolveOrderStoreName, storeId, whatsappNumber]);

  const handleConfirmCancel = async (order: SalesOrderRecord) => {
    if (cancellingReceipt) return;
    setCancellingReceipt(order.receiptNumber);
    setCancelError(null);
    try {
      const cancelled = await dataRepository.cancelConsumerOrder(order.storeId, order.receiptNumber, {
        sessionId: sessionId || order.sessionId,
        whatsappNumber: whatsappNumber || order.whatsappNumber,
        reason: 'Dibatalkan oleh konsumen dalam batas waktu 2 menit',
      });
      setConfirmCancelReceipt(null);
      dispatchLocalStoreSync('orders', order.storeId, order.receiptNumber);
      setOrders((prev) =>
        prev.map((item) => (item.receiptNumber === order.receiptNumber ? cancelled : item))
      );
      onOrderCancelled?.(cancelled);
    } catch (err: unknown) {
      setCancelError(
        toFriendlyErrorMessage(err, copy.cancelFailFallback)
      );
    } finally {
      setCancellingReceipt(null);
    }
  };

  if (loading && orders.length === 0 && !showEmptyHint) {
    return null;
  }

  if (orders.length === 0) {
    if (!showEmptyHint) return null;
    return (
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-center text-xs text-slate-600">
        {copy.emptyHint}
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-label={resolvedTitle}>
      {/* Prominent Ready-For-Pickup Notification Banners */}
      {readyBanners.map((readyOrder) => (
        <div
          key={`ready-banner-${readyOrder.receiptNumber}`}
          role="alert"
          className="rounded-2xl bg-gradient-to-r from-[#ECFDF5] via-[#D1FAE5] to-[#E0F2FE] border-2 border-emerald-400 p-4 shadow-md flex items-start justify-between gap-3 animate-pastel-pop"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BellRing className="w-5 h-5 animate-bounce" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-sm sm:text-base font-black text-emerald-950">
                {copy
                  .bannerReadyTitle(
                    getOrderDisplayNumber(readyOrder, resolveOrderStoreName(readyOrder))
                  )
                  .replace(/#\s*(?=\S)/g, '')}
              </p>
              <p className="text-xs font-semibold text-emerald-900 leading-relaxed">
                {copy.bannerReadyBody(resolveOrderStoreName(readyOrder), readyOrder.assignedSprinterName ?? undefined)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setReadyBanners((prev) =>
                prev.filter((b) => b.receiptNumber !== readyOrder.receiptNumber)
              )
            }
            aria-label={copy.closeReadyAria}
            className="w-8 h-8 rounded-full bg-white/85 hover:bg-white text-emerald-900 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}

      {!compact && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
            {resolvedTitle}
          </h2>
          <span className="text-xs font-bold text-[#0369A1] tabular-nums">
            {copy.ordersCountBadge(orders.length)}
          </span>
        </div>
      )}

      {cancelError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2"
        >
          <span>{cancelError}</span>
          <button
            type="button"
            onClick={() => setCancelError(null)}
            className="text-rose-700 hover:text-rose-950 p-1 cursor-pointer"
            aria-label={copy.closeErrAria}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {orders.map((order) => {
          const createdMs = Date.parse(order.createdAt);
          const isIncoming = !order.status || order.status === 'incoming';
          const isPreparing = order.status === 'preparing';
          const isReady = order.status === 'ready_for_pickup';
          const isPrinted = order.status === 'printed';
          const isCancelled = order.status === 'cancelled';
          const isActivePrep = isIncoming || isPreparing;

          const stopwatchEndMs = isCancelled
            ? Date.parse(order.cancelledAt || order.createdAt) || nowMs
            : isReady || isPrinted
              ? Date.parse(order.readyAt || order.printedAt || order.createdAt) || nowMs
              : nowMs;
          const elapsedText = formatStopwatchDuration(order.createdAt, stopwatchEndMs);

          const cancelRemainingMs = Number.isNaN(createdMs)
            ? 0
            : Math.max(0, CONSUMER_CANCEL_WINDOW_MS - (nowMs - createdMs));
          const canCancel = isActivePrep && cancelRemainingMs > 0;
          const emptyItems = order.items.filter((it) => it.prepStatus === 'empty');
          const orderStoreName = resolveOrderStoreName(order);
          const feeAmount = Number(order.serviceFee ?? order.priorityFee ?? 0);
          const isConfirmingThis = confirmCancelReceipt === order.receiptNumber;
          const isCancellingThis = cancellingReceipt === order.receiptNumber;

          const isFocused = Boolean(
            focusReceiptNumber && order.receiptNumber === focusReceiptNumber
          );

          return (
            <article
              key={order.receiptNumber}
              className={`rounded-2xl border p-4 shadow-xs space-y-3 transition-all ${
                isFocused ? 'ring-2 ring-sky-400 ' : ''
              }${
                isReady
                  ? 'bg-gradient-to-br from-[#ECFDF5] via-white to-[#E0F2FE]/60 border-emerald-400'
                  : isCancelled
                    ? 'bg-rose-50/60 border-rose-200'
                    : 'bg-white border-sky-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-extrabold text-[#0369A1]">
                      {getOrderDisplayNumber(order, orderStoreName)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-[#1E293B] inline-flex items-center gap-1">
                      <Store className="w-3.5 h-3.5 text-[#0284C7]" />
                      {orderStoreName}
                    </span>
                  </div>

                  {isReady ? (
                    <p className="text-xs sm:text-sm font-black text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>{copy.statusReady}</span>
                    </p>
                  ) : isPrinted ? (
                    <p className="text-xs sm:text-sm font-extrabold text-[#0369A1] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{copy.statusPrinted}</span>
                    </p>
                  ) : isCancelled ? (
                    <p className="text-xs sm:text-sm font-extrabold text-rose-700 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>{copy.statusCancelled}</span>
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm font-extrabold text-[#0369A1] flex items-center gap-1.5">
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0284C7]" />
                      </span>
                      <span>
                        {isPreparing
                          ? copy.statusPreparing(order.assignedSprinterName ?? undefined)
                          : copy.statusIncoming}
                      </span>
                    </p>
                  )}
                </div>

                {/* Live Stopwatch Badge */}
                <div
                  className={`px-3 py-1 rounded-xl border text-right shrink-0 ${
                    isReady || isPrinted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : isCancelled
                        ? 'bg-rose-100/70 border-rose-200 text-rose-800'
                        : 'bg-sky-50 border-sky-200 text-[#0369A1]'
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wide opacity-80 flex items-center justify-end gap-1">
                    <Timer className="w-3 h-3" />
                    <span>{isActivePrep ? copy.prepTimeLabel : copy.processDurationLabel}</span>
                  </p>
                  <p className="font-mono text-sm font-black tabular-nums">{elapsedText}</p>
                </div>
              </div>

              {/* Animated Progress Strip while Preparing */}
              {isActivePrep && (
                <div className="space-y-1">
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden relative">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isPreparing
                          ? 'w-3/4 bg-gradient-to-r from-[#0EA5E9] via-[#10B981] to-[#38BDF8] animate-pulse'
                          : 'w-1/3 bg-gradient-to-r from-[#38BDF8] to-[#0EA5E9] animate-pulse'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Highlight Empty Items (✕ -> Rp 0) if marked by Sprinter */}
              {emptyItems.length > 0 && !isCancelled && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-1 text-xs">
                  <p className="font-extrabold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.emptyItemsWarning(emptyItems.length)}</span>
                  </p>
                  <ul className="space-y-0.5 pl-5 list-disc text-rose-700 font-medium">
                    {emptyItems.map((it, idx) => (
                      <li key={`${it.productId}-empty-${idx}`}>
                        {it.brand} {it.productName} ({it.quantity}x) →{' '}
                        <span className="font-mono font-bold">Rp 0</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Order Total Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100">
                <div className="text-slate-600 tabular-nums">
                  <span>{copy.summaryLine(order.items.length, formatRupiah(order.subtotalAmount))}</span>
                  {feeAmount > 0 && <span>{copy.serviceFeeAddon(formatRupiah(feeAmount))}</span>}
                </div>
                <span className="font-mono text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {cleanColonLabel(copy.totalLabel)}: {formatRupiah(order.totalAmount)}
                </span>
              </div>

              {/* 2-Minute Cancel Action & Countdown */}
              {canCancel && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  {!isConfirmingThis ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-800 inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>{copy.cancelWindowLabel(formatCountdownMmSs(cancelRemainingMs))}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCancelError(null);
                          setConfirmCancelReceipt(order.receiptNumber);
                        }}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{copy.cancelBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 space-y-2.5">
                      <p className="text-xs font-bold text-rose-900">
                        {copy
                          .cancelConfirmAsk(
                            getOrderDisplayNumber(order, orderStoreName),
                            formatCountdownMmSs(cancelRemainingMs)
                          )
                          .replace(/#\s*(?=\S)/g, '')}
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isCancellingThis}
                          onClick={() => setConfirmCancelReceipt(null)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          {copy.cancelKeepBtn}
                        </button>
                        <button
                          type="button"
                          disabled={isCancellingThis}
                          onClick={() => void handleConfirmCancel(order)}
                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {isCancellingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{isCancellingThis ? copy.cancellingBtn : copy.cancelYesBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!canCancel && isActivePrep && (
                <p className="text-[11px] font-medium text-slate-500">
                  {copy.cancelExpiredNote}
                </p>
              )}

              {/* Quick Open Store link when viewing across stores */}
              {onOpenStore && !storeId && !isCancelled && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenStore(order.storeId)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{copy.openCatalogBtn}</span>
                  </button>
                </div>
              )}

              {isReady && (
                <div className="rounded-xl bg-emerald-100/80 border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    {copy.showOrderNumberPre}{' '}
                    <strong className="font-mono">{getOrderDisplayNumber(order, orderStoreName)}</strong>{' '}
                    {copy.showOrderNumberPost}
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
