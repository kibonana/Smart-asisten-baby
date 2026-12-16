import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCircle2, ExternalLink, Info, Settings, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DEVICE_PERMISSIONS_COPY } from '../i18n/dictionaries/devicePermissions';
import type { AppLanguage } from '../i18n/types';
import { registerDevicePushToken } from '../services/deviceTokenService';
import {
  getSystemNotificationPermission,
  isSystemNotificationSupported,
  requestSystemNotificationPermission,
  syncPushSubscriptionWithServer,
} from '../services/notificationService';
import {
  NOTIF_BANNER_CHANGE_EVENT,
  detectDevicePlatform,
  hideNotificationBanner,
  isNotificationBannerHidden,
  openDevicePermissionSettings,
  openPhoneNotificationSettings,
} from '../services/permissionsService';

interface NotificationBannerCopy {
  grantedText: string;
  deniedBefore: string;
  deniedStrong: string;
  deniedAfter: string;
  closeAria: string;
  laterAria: string;
  title: string;
  enableBtn: string;
  enablingBtn: string;
  descDeveloper: string;
  descConsumer: string;
  descSprinter: string;
  descStaff: string;
}

const NOTIF_COPY: Record<AppLanguage, NotificationBannerCopy> = {
  id: {
    grantedText: 'Notifikasi HP aktif! Pembaruan pesanan akan muncul meski aplikasi ditutup.',
    deniedBefore: 'Notifikasi diblokir browser. Aktifkan izin ',
    deniedStrong: 'Notifikasi',
    deniedAfter: ' di pengaturan situs/HP agar info pesanan muncul saat aplikasi ditutup.',
    closeAria: 'Tutup',
    laterAria: 'Nanti saja',
    title: 'Notifikasi Pesanan di Layar HP',
    enableBtn: 'Aktifkan Notifikasi',
    enablingBtn: 'Mengaktifkan...',
    descDeveloper: 'Aktifkan notifikasi HP agar pembayaran masuk dari toko, tagihan jatuh tempo, dan toko baru langsung muncul di bilah notifikasi meski aplikasi ditutup.',
    descConsumer: 'Dapatkan pemberitahuan otomatis di layar HP saat pesanan dikonfirmasi, disiapkan, hingga siap diambil, meski aplikasi ditutup.',
    descSprinter: 'Aktifkan notifikasi HP agar orderan dan tugas penyiapan baru langsung muncul di layar HP walau aplikasi ditutup.',
    descStaff: 'Aktifkan notifikasi HP agar pesanan baru, pembayaran lunas, & status order langsung muncul meski aplikasi ditutup.',
  },
  en: {
    grantedText: 'Phone notifications enabled! Order updates will appear even when the app is closed.',
    deniedBefore: 'Notifications are blocked by your browser. Enable ',
    deniedStrong: 'Notifications',
    deniedAfter: ' in site/device settings to receive order updates when the app is closed.',
    closeAria: 'Close',
    laterAria: 'Not now',
    title: 'Order Notifications on Your Device',
    enableBtn: 'Enable Notifications',
    enablingBtn: 'Enabling...',
    descDeveloper: 'Enable notifications so store payments, due invoices, and new store signups appear in your notification bar even when closed.',
    descConsumer: 'Get instant alerts when your order is confirmed, being prepared, and ready for pickup, even if the app is closed.',
    descSprinter: 'Enable notifications so new incoming orders and prep tasks appear right on your phone screen.',
    descStaff: 'Enable notifications so new orders, paid checkouts, and order updates appear even when minimized.',
  },
  de: {
    grantedText: 'Benachrichtigungen aktiv! Bestellupdates erscheinen auch bei geschlossener App.',
    deniedBefore: 'Benachrichtigungen sind blockiert. Aktivieren Sie ',
    deniedStrong: 'Benachrichtigungen',
    deniedAfter: ' in den Website-/Geräteeinstellungen für Updates im Hintergrund.',
    closeAria: 'Schließen',
    laterAria: 'Später',
    title: 'Bestellbenachrichtigungen auf dem Gerät',
    enableBtn: 'Benachrichtigungen aktivieren',
    enablingBtn: 'Wird aktiviert...',
    descDeveloper: 'Aktivieren Sie Benachrichtigungen für Zahlungen, fällige Rechnungen und neue Shops auch im Hintergrund.',
    descConsumer: 'Erhalten Sie automatische Hinweise bei Bestätigung, Vorbereitung und Abholbereitschaft Ihrer Bestellung.',
    descSprinter: 'Erhalten Sie neue Bestellungen und Aufgaben direkt in der Benachrichtigungsleiste.',
    descStaff: 'Erhalten Sie neue Bestellungen, bezahlte Vorgänge und Statusupdates auch im Hintergrund.',
  },
  vi: {
    grantedText: 'Đã bật thông báo! Cập nhật đơn hàng sẽ hiển thị ngay cả khi đóng ứng dụng.',
    deniedBefore: 'Thông báo đang bị trình duyệt chặn. Hãy bật quyền ',
    deniedStrong: 'Thông báo',
    deniedAfter: ' trong cài đặt trang web/điện thoại để nhận tin khi đóng ứng dụng.',
    closeAria: 'Đóng',
    laterAria: 'Để sau',
    title: 'Thông báo đơn hàng trên điện thoại',
    enableBtn: 'Bật thông báo',
    enablingBtn: 'Đang bật...',
    descDeveloper: 'Bật thông báo để nhận thông tin thanh toán cửa hàng, hóa đơn đến hạn và cửa hàng mới ngay cả khi đóng app.',
    descConsumer: 'Nhận thông báo tự động khi đơn được xác nhận, đang chuẩn bị đến khi sẵn sàng nhận hàng.',
    descSprinter: 'Bật thông báo để đơn hàng và nhiệm vụ soạn hàng mới hiện ngay trên màn hình điện thoại.',
    descStaff: 'Bật thông báo để đơn mới, thanh toán thành công & trạng thái đơn hiện ngay cả khi thu nhỏ app.',
  },
  tl: {
    grantedText: 'Aktibo na ang mga abiso! Lalabas ang mga update ng order kahit nakasara ang app.',
    deniedBefore: 'Naka-block ang mga notification sa browser. I-on ang ',
    deniedStrong: 'Notifications',
    deniedAfter: ' sa settings ng site/telepono para makatanggap ng update kahit nakasara ang app.',
    closeAria: 'Isara',
    laterAria: 'Mamaya na',
    title: 'Mga Abiso ng Order sa Telepono',
    enableBtn: 'I-on ang Abiso',
    enablingBtn: 'Ino-on...',
    descDeveloper: 'I-on ang mga abiso para agad makita ang bayad ng tindahan, takdang singil, at bagong tindahan.',
    descConsumer: 'Makatanggap ng awtomatikong abiso kapag nakumpirma, inihahanda, o handa nang kunin ang order mo.',
    descSprinter: 'I-on ang abiso para agad lumabas ang mga bagong order at gawain kahit nakasara ang app.',
    descStaff: 'I-on ang abiso para lumabas ang mga bagong order, bayad, at update kahit nakasara ang app.',
  },
  ko: {
    grantedText: '기기 알림이 활성화되었습니다! 앱이 닫혀 있어도 주문 알림을 받을 수 있습니다.',
    deniedBefore: '브라우저에서 알림이 차단되었습니다. 사이트/기기 설정에서 ',
    deniedStrong: '알림',
    deniedAfter: ' 권한을 허용해 주세요.',
    closeAria: '닫기',
    laterAria: '나중에',
    title: '휴대폰 주문 알림 받기',
    enableBtn: '알림 켜기',
    enablingBtn: '활성화 중...',
    descDeveloper: '앱이 닫혀 있어도 매장 결제, 만기 청구서 및 신규 매장 알림을 즉시 받아보세요.',
    descConsumer: '주문 확인, 상품 준비 및 픽업 준비 완료 알림을 앱이 닫혀 있어도 자동으로 받아보세요.',
    descSprinter: '새 주문 및 준비 작업이 도착하면 휴대폰 화면에 바로 알림을 띄워줍니다.',
    descStaff: '새 주문, 결제 완료 및 주문 상태 변경 알림을 앱이 백그라운드에 있어도 즉시 받아보세요.',
  },
  ja: {
    grantedText: '端末通知が有効になりました！アプリを閉じていても注文状況が届きます。',
    deniedBefore: 'ブラウザで通知がブロックされています。設定から ',
    deniedStrong: '通知',
    deniedAfter: ' を許可してください。',
    closeAria: '閉じる',
    laterAria: '後で',
    title: 'スマホ画面への注文通知',
    enableBtn: '通知を有効にする',
    enablingBtn: '有効化中...',
    descDeveloper: 'アプリを閉じていても店舗からの入金、請求期限、新規店舗登録を通知バーで受け取れます。',
    descConsumer: '注文確認から準備中、受取準備完了まで、アプリを閉じていても自動でお知らせします。',
    descSprinter: '新しい注文やピッキング作業をアプリ終了中でもスマホ画面に即通知します。',
    descStaff: '新規注文、決済完了、注文ステータス更新をバックグラウンドでも通知します。',
  },
  ar: {
    grantedText: 'تم تفعيل إشعارات الهاتف! ستظهر تحديثات الطلبات حتى عند إغلاق التطبيق.',
    deniedBefore: 'تم حظر الإشعارات بواسطة المتصفح. فعّل إذن ',
    deniedStrong: 'الإشعارات',
    deniedAfter: ' من إعدادات الموقع أو الهاتف لتلقي التحديثات.',
    closeAria: 'إغلاق',
    laterAria: 'لاحقًا',
    title: 'إشعارات الطلبات على شاشة الهاتف',
    enableBtn: 'تفعيل الإشعارات',
    enablingBtn: 'جارٍ التفعيل...',
    descDeveloper: 'فعّل الإشعارات لتصلك دفعات المتاجر والفواتير المستحقة وتسجيلات المتاجر الجديدة فورًا.',
    descConsumer: 'احصل على إشعارات تلقائية عند تأكيد طلبك وتجهيزه وحتى جاهزيته للاستلام.',
    descSprinter: 'فعّل الإشعارات لتظهر الطلبات الجديدة ومهام التجهيز فورًا على شاشة هاتفك.',
    descStaff: 'فعّل الإشعارات لتظهر الطلبات الجديدة والمدفوعات وتحديثات الحالة حتى في الخلفية.',
  },
  zh: {
    grantedText: '手机通知已开启！即使关闭应用也能实时收到订单状态推送。',
    deniedBefore: '浏览器已拦截通知权限。请在站点或系统设置中开启 ',
    deniedStrong: '通知权限',
    deniedAfter: '，以便在后台及时接收提醒。',
    closeAria: '关闭',
    laterAria: '稍后再说',
    title: '手机通知栏订单提醒',
    enableBtn: '开启通知提醒',
    enablingBtn: '正在开启...',
    descDeveloper: '开启通知后，即使应用在后台或已关闭，也能收到门店回款、到期账单及新门店提醒。',
    descConsumer: '订单确认、备货中及可取货状态将自动推送至手机通知栏，无需一直打开页面。',
    descSprinter: '开启通知后，新订单及备货任务将直接推送至手机屏幕，避免漏单。',
    descStaff: '开启通知后，新订单、到账付款及状态变更将在手机后台实时提醒。',
  },
  pt: {
    grantedText: 'Notificações ativas! Atualizações dos pedidos aparecerão mesmo com a app fechada.',
    deniedBefore: 'As notificações estão bloqueadas no navegador. Ative as ',
    deniedStrong: 'Notificações',
    deniedAfter: ' nas definições do site/telemóvel.',
    closeAria: 'Fechar',
    laterAria: 'Agora não',
    title: 'Notificações de Pedidos no Telemóvel',
    enableBtn: 'Ativar Notificações',
    enablingBtn: 'A ativar...',
    descDeveloper: 'Ative as notificações para receber alertas de pagamentos, faturas e novas lojas mesmo em segundo plano.',
    descConsumer: 'Receba avisos automáticos quando o pedido for confirmado, preparado e estiver pronto para levantamento.',
    descSprinter: 'Ative as notificações para receber novos pedidos e tarefas diretamente no ecrã.',
    descStaff: 'Ative as notificações para acompanhar novos pedidos e pagamentos em tempo real.',
  },
  ms: {
    grantedText: 'Pemberitahuan telefon aktif! Kemas kini pesanan akan muncul walaupun aplikasi ditutup.',
    deniedBefore: 'Pemberitahuan disekat pelayar. Aktifkan kebenaran ',
    deniedStrong: 'Pemberitahuan',
    deniedAfter: ' dalam tetapan laman/telefon untuk terima makluman.',
    closeAria: 'Tutup',
    laterAria: 'Nanti sahaja',
    title: 'Pemberitahuan Pesanan di Skrin Telefon',
    enableBtn: 'Aktifkan Pemberitahuan',
    enablingBtn: 'Mengaktifkan...',
    descDeveloper: 'Aktifkan pemberitahuan telefon supaya bayaran kedai, bil tamat tempoh, dan kedai baharu terus muncul.',
    descConsumer: 'Terima makluman automatik apabila pesanan disahkan, disediakan, sehingga sedia diambil.',
    descSprinter: 'Aktifkan pemberitahuan telefon supaya pesanan masuk dan tugasan penyediaan terus dipaparkan.',
    descStaff: 'Aktifkan pemberitahuan telefon supaya pesanan baharu, bayaran lunas & status pesanan terus muncul.',
  },
};

interface NotificationPermissionBannerProps {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
  compact?: boolean;
}

export const NotificationPermissionBanner: React.FC<NotificationPermissionBannerProps> = ({
  role,
  token,
  storeId,
  phone,
  trackedReceipts,
  compact = false,
}) => {
  const { language } = useI18n();
  const copy = NOTIF_COPY[language] || NOTIF_COPY.id;
  const permCopy = DEVICE_PERMISSIONS_COPY[language] || DEVICE_PERMISSIONS_COPY.en;
  const [supported] = useState(() => isSystemNotificationSupported());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getSystemNotificationPermission()
  );
  const [requesting, setRequesting] = useState(false);
  const [dismissed, setDismissed] = useState(() => isNotificationBannerHidden(role));
  const [justGranted, setJustGranted] = useState(false);
  const [showSettingsGuide, setShowSettingsGuide] = useState(false);

  const handleDismissForever = () => {
    hideNotificationBanner(role, true);
    setDismissed(true);
    setJustGranted(false);
  };

  useEffect(() => {
    setDismissed(isNotificationBannerHidden(role));
    const onHiddenChange = () => {
      if (isNotificationBannerHidden(role)) {
        setDismissed(true);
      }
    };
    window.addEventListener(NOTIF_BANNER_CHANGE_EVENT, onHiddenChange);
    return () => {
      window.removeEventListener(NOTIF_BANNER_CHANGE_EVENT, onHiddenChange);
    };
  }, [role]);

  useEffect(() => {
    if (!supported) return;
    const syncPermission = () => {
      setPermission(getSystemNotificationPermission());
    };
    document.addEventListener('visibilitychange', syncPermission);
    window.addEventListener('focus', syncPermission);
    return () => {
      document.removeEventListener('visibilitychange', syncPermission);
      window.removeEventListener('focus', syncPermission);
    };
  }, [supported]);

  useEffect(() => {
    if (permission !== 'granted') return;
    void syncPushSubscriptionWithServer({
      role,
      token,
      storeId,
      phone,
      trackedReceipts,
    });
    void registerDevicePushToken({
      role,
      token,
      storeId,
      phone,
      trackedReceipts,
      promptIfDefault: false,
    });
  }, [permission, role, token, storeId, phone, trackedReceipts]);

  if (!supported || dismissed) return null;
  if (permission === 'granted' && !justGranted) return null;

  const handleEnable = async () => {
    setRequesting(true);
    try {
      const next = await requestSystemNotificationPermission();
      setPermission(next);
      if (next === 'granted') {
        setJustGranted(true);
        await syncPushSubscriptionWithServer({
          role,
          token,
          storeId,
          phone,
          trackedReceipts,
        });
        await registerDevicePushToken({
          role,
          token,
          storeId,
          phone,
          trackedReceipts,
          promptIfDefault: false,
        });
        window.setTimeout(() => setJustGranted(false), 3500);
      } else if (next === 'denied') {
        const res = await openDevicePermissionSettings('notifications');
        if (res === 'guide') {
          setShowSettingsGuide(true);
        }
      }
    } finally {
      setRequesting(false);
    }
  };

  const handleDirectPhoneSettings = async () => {
    setRequesting(true);
    try {
      const res = await openPhoneNotificationSettings({
        role,
        token,
        storeId,
        phone,
        trackedReceipts,
      });
      setPermission(getSystemNotificationPermission());
      if (res.settingsOutcome === 'guide') {
        setShowSettingsGuide((prev) => !prev);
      }
    } finally {
      setRequesting(false);
    }
  };

  if (justGranted) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs font-bold text-emerald-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{copy.grantedText}</span>
        </div>
        <button
          type="button"
          onClick={handleDismissForever}
          aria-label={copy.closeAria}
          className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (permission === 'denied') {
    const plat = detectDevicePlatform();
    const guideText =
      plat === 'capacitor_android' || plat === 'capacitor_ios'
        ? permCopy.guideCapacitorHint
        : plat === 'android_chrome'
          ? permCopy.guideAndroidChrome
          : plat === 'ios_safari'
            ? permCopy.guideIosSafari
            : plat === 'desktop_chrome'
              ? permCopy.guideDesktopChrome
              : permCopy.guideDesktopOther;
    return (
      <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 space-y-2 text-xs text-amber-900">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              {copy.deniedBefore}
              <strong>{copy.deniedStrong}</strong>
              {copy.deniedAfter}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const res = await openDevicePermissionSettings('notifications');
                if (res === 'guide') {
                  setShowSettingsGuide((prev) => !prev);
                }
              }}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-amber-200/80 hover:bg-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{permCopy.actionOpenPhoneSettings}</span>
            </button>
            <button
              type="button"
              onClick={handleDismissForever}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-white/90 hover:bg-white border border-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{permCopy.hideDoneBtn}</span>
            </button>
          </div>
        </div>
        {showSettingsGuide && (
          <div className="text-[11px] text-amber-900/90 leading-relaxed pl-6 space-y-1">
            <p>{guideText}</p>
            {(plat === 'android_chrome' || plat === 'capacitor_android') && (
              <p className="font-semibold">{permCopy.guideAndroidNotifExtra}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  const descriptionText =
    role === 'developer'
      ? copy.descDeveloper
      : role === 'consumer'
        ? copy.descConsumer
        : role === 'sprinter'
          ? copy.descSprinter
          : copy.descStaff;

  const plat = detectDevicePlatform();
  const inlineGuideText =
    plat === 'capacitor_android' || plat === 'capacitor_ios'
      ? permCopy.guideCapacitorHint
      : plat === 'android_chrome'
        ? permCopy.guideAndroidChrome
        : plat === 'ios_safari'
          ? permCopy.guideIosSafari
          : plat === 'desktop_chrome'
            ? permCopy.guideDesktopChrome
            : permCopy.guideDesktopOther;

  return (
    <div
      className={`rounded-2xl bg-gradient-to-r from-[#E0F2FE] via-white to-[#ECFDF5] border border-sky-200 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      } space-y-2 shadow-xs`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => void handleDirectPhoneSettings()}
          className="flex items-start sm:items-center gap-2.5 min-w-0 text-left cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-xl bg-sky-100 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] group-hover:text-[#0284C7] transition-colors">
              {copy.title}
            </p>
            <p className="text-[11px] sm:text-xs text-[#475569] leading-snug">{descriptionText}</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            disabled={requesting}
            onClick={() => void handleEnable()}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{requesting ? copy.enablingBtn : copy.enableBtn}</span>
          </button>
          <button
            type="button"
            disabled={requesting}
            onClick={() => void handleDirectPhoneSettings()}
            title={permCopy.actionOpenPhoneSettings}
            aria-label={permCopy.actionOpenPhoneSettings}
            className="w-8 h-8 rounded-full hover:bg-sky-100 text-[#0369A1] flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDismissForever}
            aria-label={copy.laterAria}
            title={permCopy.hideDoneBtn}
            className="w-8 h-8 rounded-full hover:bg-sky-100 text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showSettingsGuide && (
        <div className="text-[11px] text-[#334155] bg-white/85 border border-sky-200/80 rounded-xl px-3 py-2 space-y-1">
          <p>{inlineGuideText}</p>
          {(plat === 'android_chrome' || plat === 'capacitor_android') && (
            <p className="font-semibold text-[#0F172A]">{permCopy.guideAndroidNotifExtra}</p>
          )}
        </div>
      )}
    </div>
  );
};
