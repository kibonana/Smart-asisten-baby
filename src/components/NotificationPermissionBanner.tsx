import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Info, X } from 'lucide-react';
import {
  getSystemNotificationPermission,
  isSystemNotificationSupported,
  requestSystemNotificationPermission,
  syncPushSubscriptionWithServer,
} from '../services/notificationService';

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
  const [supported] = useState(() => isSystemNotificationSupported());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getSystemNotificationPermission()
  );
  const [requesting, setRequesting] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [justGranted, setJustGranted] = useState(false);

  useEffect(() => {
    if (!supported) return;
    const syncPermission = () => {
      setPermission(getSystemNotificationPermission());
    };
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      document.removeEventListener('visibilitychange', syncPermission);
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
        window.setTimeout(() => setJustGranted(false), 3500);
      }
    } finally {
      setRequesting(false);
    }
  };

  if (justGranted) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold text-emerald-800">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>Notifikasi HP aktif! Pembaruan pesanan akan muncul meski aplikasi ditutup.</span>
      </div>
    );
  }

  if (permission === 'denied') {
    return (
      <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 flex items-start justify-between gap-2.5 text-xs text-amber-900">
        <div className="flex items-start gap-2 min-w-0">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Notifikasi diblokir browser. Aktifkan izin <strong>Notifikasi</strong> di pengaturan
            situs/HP agar info pesanan muncul saat aplikasi ditutup.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Tutup"
          className="text-amber-700 hover:text-amber-900 p-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const descriptionText =
    role === 'developer'
      ? 'Aktifkan notifikasi HP agar pembayaran masuk dari toko, tagihan jatuh tempo, dan toko baru langsung muncul di bilah notifikasi meski aplikasi ditutup.'
      : role === 'consumer'
        ? 'Dapatkan pemberitahuan otomatis di layar HP saat pesanan dikonfirmasi, disiapkan, hingga siap diambil, meski aplikasi ditutup.'
        : role === 'sprinter'
          ? 'Aktifkan notifikasi HP agar orderan dan tugas penyiapan baru langsung muncul di layar HP walau aplikasi ditutup.'
          : 'Aktifkan notifikasi HP agar pesanan baru, pembayaran lunas, & status order langsung muncul meski aplikasi ditutup.';

  return (
    <div
      className={`rounded-2xl bg-gradient-to-r from-[#E0F2FE] via-white to-[#ECFDF5] border border-sky-200 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      } flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-sky-100 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B]">
            Notifikasi Pesanan di Layar HP
          </p>
          <p className="text-[11px] sm:text-xs text-[#475569] leading-snug">{descriptionText}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          disabled={requesting}
          onClick={() => void handleEnable()}
          className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>{requesting ? 'Mengaktifkan...' : 'Aktifkan Notifikasi'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Nanti saja"
          className="w-8 h-8 rounded-full hover:bg-sky-100 text-[#64748B] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
