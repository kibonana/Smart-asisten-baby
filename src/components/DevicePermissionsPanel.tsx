import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bluetooth,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DEVICE_PERMISSIONS_COPY } from '../i18n/dictionaries/devicePermissions';
import {
  getPushDiagnostics,
  registerDevicePushToken,
  type PushDiagnosticStatus,
} from '../services/deviceTokenService';
import {
  sendTestPushFlow1,
  sendTestPushFlow2,
} from '../services/notificationTrigger';
import {
  detectDevicePlatform,
  getChromeSiteSettingsUrl,
  inspectAllDevicePermissions,
  openDevicePermissionSettings,
  openPhoneNotificationSettings,
  requestSingleDevicePermission,
  type DevicePermissionId,
  type DevicePermissionSnapshot,
} from '../services/permissionsService';

interface DevicePermissionsPanelProps {
  mode: 'home' | 'modal';
  roleContext?: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
  onAllCoreGranted?: () => void;
  onStatusChange?: (snapshots: Record<DevicePermissionId, DevicePermissionSnapshot>) => void;
}

const DEFAULT_SNAPSHOTS: Record<DevicePermissionId, DevicePermissionSnapshot> = {
  geolocation: { id: 'geolocation', state: 'prompt', supported: true },
  notifications: { id: 'notifications', state: 'prompt', supported: true },
  storage: { id: 'storage', state: 'prompt', supported: true },
  audio: { id: 'audio', state: 'prompt', supported: true },
  bluetooth: { id: 'bluetooth', state: 'prompt', supported: false },
};

export const DevicePermissionsPanel: React.FC<DevicePermissionsPanelProps> = ({
  mode,
  roleContext = 'consumer',
  token,
  storeId,
  phone,
  trackedReceipts,
  onAllCoreGranted,
  onStatusChange,
}) => {
  const { language } = useI18n();
  const copy = DEVICE_PERMISSIONS_COPY[language] || DEVICE_PERMISSIONS_COPY.en;
  const platform = useMemo(() => detectDevicePlatform(), []);

  const [snapshots, setSnapshots] =
    useState<Record<DevicePermissionId, DevicePermissionSnapshot>>(DEFAULT_SNAPSHOTS);
  const [pushDiag, setPushDiag] = useState<PushDiagnosticStatus | null>(null);
  const [busyId, setBusyId] = useState<DevicePermissionId | null>(null);
  const [testingFlow, setTestingFlow] = useState<1 | 2 | null>(null);
  const [enablingAll, setEnablingAll] = useState(false);
  const [activeGuideId, setActiveGuideId] = useState<DevicePermissionId | null>(null);
  const [copiedId, setCopiedId] = useState<DevicePermissionId | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [statusIsWarning, setStatusIsWarning] = useState(false);

  const pushCtx = useMemo(
    () => ({
      role: roleContext,
      token,
      storeId,
      phone,
      trackedReceipts,
    }),
    [roleContext, token, storeId, phone, trackedReceipts]
  );

  const refreshPermissions = useCallback(async () => {
    const [next, diag] = await Promise.all([
      inspectAllDevicePermissions({ includeBluetooth: true }),
      getPushDiagnostics(),
    ]);
    setSnapshots(next);
    setPushDiag(diag);
    onStatusChange?.(next);

    if (next.notifications.state === 'granted' && diag.tokenMode === 'none') {
      await registerDevicePushToken({
        ...pushCtx,
        promptIfDefault: false,
      }).catch(() => ({ ok: false, permission: 'granted' as const }));
      const updatedDiag = await getPushDiagnostics();
      setPushDiag(updatedDiag);
    }

    const coreReady = (['geolocation', 'notifications', 'storage', 'audio'] as DevicePermissionId[])
      .filter((id) => next[id].supported)
      .every((id) => next[id].state === 'granted');
    if (coreReady) {
      onAllCoreGranted?.();
    }
    return next;
  }, [onAllCoreGranted, onStatusChange, pushCtx]);

  useEffect(() => {
    void refreshPermissions();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void refreshPermissions();
      }
    };
    const handleFocus = () => {
      void refreshPermissions();
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleFocus);

    let geoPermStatus: PermissionStatus | null = null;
    let notifPermStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      void refreshPermissions();
    };

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.permissions?.query === 'function') {
        void navigator.permissions
          .query({ name: 'geolocation' })
          .then((st) => {
            geoPermStatus = st;
            st.addEventListener?.('change', handlePermChange);
          })
          .catch(() => {});
        void navigator.permissions
          .query({ name: 'notifications' as PermissionName })
          .then((st) => {
            notifPermStatus = st;
            st.addEventListener?.('change', handlePermChange);
          })
          .catch(() => {});
      }
    } catch {
      // Ignore Permissions API restriction in sandboxed environments
    }

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleFocus);
      geoPermStatus?.removeEventListener?.('change', handlePermChange);
      notifPermStatus?.removeEventListener?.('change', handlePermChange);
    };
  }, [refreshPermissions]);

  const items = useMemo(() => {
    const list: Array<{
      id: DevicePermissionId;
      title: string;
      desc: string;
      icon: React.ReactNode;
      snap: DevicePermissionSnapshot;
    }> = [
      {
        id: 'geolocation',
        title: copy.gpsTitle,
        desc: copy.gpsDesc,
        icon: <MapPin className="w-4 h-4 text-[#0284C7]" />,
        snap: snapshots.geolocation,
      },
      {
        id: 'notifications',
        title: copy.notifTitle,
        desc: copy.notifDesc,
        icon: <Bell className="w-4 h-4 text-[#059669]" />,
        snap: snapshots.notifications,
      },
      {
        id: 'storage',
        title: copy.storageTitle,
        desc: copy.storageDesc,
        icon: <Database className="w-4 h-4 text-[#6366F1]" />,
        snap: snapshots.storage,
      },
      {
        id: 'audio',
        title: copy.audioTitle,
        desc: copy.audioDesc,
        icon: <Volume2 className="w-4 h-4 text-[#D97706]" />,
        snap: snapshots.audio,
      },
    ];

    if (snapshots.bluetooth.supported) {
      list.push({
        id: 'bluetooth',
        title: copy.bluetoothTitle,
        desc: copy.bluetoothDesc,
        icon: <Bluetooth className="w-4 h-4 text-[#0284C7]" />,
        snap: snapshots.bluetooth,
      });
    }
    return list.filter((it) => it.snap.supported);
  }, [copy, snapshots]);

  const grantedCount = useMemo(
    () => items.filter((it) => it.snap.state === 'granted').length,
    [items]
  );
  const allGranted = items.length > 0 && grantedCount === items.length;
  const hasPendingCore = items.some((it) => it.id !== 'bluetooth' && it.snap.state !== 'granted');

  const getGuideText = (): string => {
    if (platform === 'capacitor_android' || platform === 'capacitor_ios') {
      return copy.guideCapacitorHint;
    }
    if (platform === 'android_chrome') return copy.guideAndroidChrome;
    if (platform === 'ios_safari') return copy.guideIosSafari;
    if (platform === 'desktop_chrome') return copy.guideDesktopChrome;
    return copy.guideDesktopOther;
  };

  const handleOpenSettingsDirect = async (id: DevicePermissionId, allowToggle = true) => {
    if (id === 'notifications') {
      setBusyId('notifications');
      try {
        const res = await openPhoneNotificationSettings(pushCtx);
        await refreshPermissions();
        if (res.settingsOutcome === 'guide') {
          setActiveGuideId((prev) => (allowToggle && prev === 'notifications' ? null : 'notifications'));
        } else {
          setActiveGuideId('notifications');
        }
      } finally {
        setBusyId(null);
      }
      return;
    }

    const result = await openDevicePermissionSettings(id);
    if (result === 'guide') {
      setActiveGuideId((prev) => (allowToggle && prev === id ? null : id));
    } else {
      setActiveGuideId(id);
    }
  };

  const handlePermissionAction = async (id: DevicePermissionId) => {
    if (busyId || enablingAll) return;
    setStatusNote('');
    setStatusIsWarning(false);

    // Tapping "Notifikasi Layar HP" always routes directly to phone notification settings & syncs push
    if (id === 'notifications') {
      await handleOpenSettingsDirect('notifications', false);
      return;
    }

    const currentState = snapshots[id].state;

    // If explicitly blocked on the device, go straight to device settings
    if (currentState === 'denied') {
      await handleOpenSettingsDirect(id, false);
      return;
    }

    setBusyId(id);
    try {
      const nextState = await requestSingleDevicePermission(id, pushCtx);
      await refreshPermissions();
      if (id === 'audio' && nextState === 'granted') {
        setStatusNote(copy.audioTestSuccess);
        setStatusIsWarning(false);
      } else if (nextState === 'denied') {
        await handleOpenSettingsDirect(id, false);
      } else if (nextState === 'granted' && activeGuideId === id) {
        setActiveGuideId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAllowAll = async () => {
    if (enablingAll || busyId) return;
    setEnablingAll(true);
    setStatusNote('');
    setStatusIsWarning(false);
    try {
      const order: DevicePermissionId[] = ['storage', 'audio', 'notifications', 'geolocation'];
      for (const id of order) {
        if (!snapshots[id].supported) continue;
        if (snapshots[id].state === 'granted' || snapshots[id].state === 'denied') continue;
        await requestSingleDevicePermission(id, pushCtx);
      }
      const after = await refreshPermissions();
      const firstDenied = order.find((id) => after[id].supported && after[id].state === 'denied');
      if (firstDenied) {
        await handleOpenSettingsDirect(firstDenied, false);
      }
    } finally {
      setEnablingAll(false);
    }
  };

  const handleCopySettingsLink = async (id: DevicePermissionId) => {
    try {
      await navigator.clipboard.writeText(getChromeSiteSettingsUrl(id));
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2600);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleRunTestNotification = async (flow: 1 | 2) => {
    if (testingFlow || busyId) return;
    setTestingFlow(flow);
    setStatusNote('');
    setStatusIsWarning(false);
    try {
      const regRes = await registerDevicePushToken({
        ...pushCtx,
        promptIfDefault: true,
      });
      await refreshPermissions();
      if (!regRes.ok || regRes.permission !== 'granted') {
        setStatusIsWarning(true);
        setStatusNote(copy.diagTestNeedPerm);
        setActiveGuideId('notifications');
        return;
      }

      const res =
        flow === 1
          ? await sendTestPushFlow1({ storeId: storeId || undefined })
          : await sendTestPushFlow2({ storeId: storeId || undefined, phone });
      setStatusIsWarning(false);
      setStatusNote(copy.diagTestSent(res.title));
      await refreshPermissions();
    } finally {
      setTestingFlow(null);
    }
  };

  const renderPermissionDiagLabel = () => {
    const p = pushDiag?.permission || 'default';
    if (p === 'granted') return copy.statusGranted;
    if (p === 'denied') return copy.statusDenied;
    if (p === 'unsupported') return copy.statusUnsupported;
    return copy.statusPrompt;
  };

  const renderSwDiagLabel = () => {
    const sw = pushDiag?.swStatus || 'missing';
    if (sw === 'active') return copy.diagSwActive;
    if (sw === 'installing') return copy.diagSwInstalling;
    if (sw === 'unsupported') return copy.diagSwUnsupported;
    return copy.diagSwMissing;
  };

  const formattedTokenPreview = useMemo(() => {
    const tok = pushDiag?.fcmToken || '';
    if (!tok) return copy.diagTokenMissing;
    if (tok.length <= 24) return tok;
    return `${tok.slice(0, 14)}...${tok.slice(-6)}`;
  }, [copy.diagTokenMissing, pushDiag?.fcmToken]);

  return (
    <section
      aria-label={mode === 'home' ? copy.homeSectionTitle : copy.modalTitle}
      className={
        mode === 'home'
          ? 'w-full max-w-md sm:max-w-2xl mt-4 rounded-3xl bg-white/95 border border-slate-200/90 shadow-[0_14px_34px_rgba(15,23,42,0.06)] overflow-hidden'
          : 'w-full rounded-2xl bg-white border border-slate-200 overflow-hidden'
      }
    >
      {/* Header strip */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] leading-snug">
              {mode === 'home' ? copy.homeSectionTitle : copy.modalTitle}
            </h2>
            <p className="text-xs text-[#475569] leading-relaxed">
              {mode === 'home' ? copy.homeSectionSubtitle : copy.modalSubtitle}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#0369A1] tabular-nums">
              {allGranted ? copy.summaryAllReady : copy.summaryProgress(grantedCount, items.length)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshPermissions()}
            aria-label={copy.recheckBtn}
            title={copy.recheckBtn}
            className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#334155] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{copy.recheckBtn}</span>
          </button>

          {hasPendingCore && (
            <button
              type="button"
              disabled={enablingAll || Boolean(busyId)}
              onClick={() => void handleAllowAll()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-xs"
            >
              {enablingAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>{enablingAll ? copy.enablingAllBtn : copy.enableAllBtn}</span>
            </button>
          )}
        </div>
      </div>

      {statusNote && (
        <div
          role="status"
          className={`px-4 sm:px-5 py-2 border-b text-xs font-semibold flex items-center gap-2 ${
            statusIsWarning
              ? 'bg-amber-50 border-amber-100 text-amber-900'
              : 'bg-emerald-50 border-emerald-100 text-emerald-800'
          }`}
        >
          {statusIsWarning ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          )}
          <span>{statusNote}</span>
        </div>
      )}

      {/* Tap List Rows */}
      <div className="divide-y divide-slate-100">
        {items.map((item) => {
          const isGranted = item.snap.state === 'granted';
          const isDenied = item.snap.state === 'denied';
          const isBusy = busyId === item.id;
          const isGuideOpen = activeGuideId === item.id;
          const isNotifRow = item.id === 'notifications';

          return (
            <div key={item.id} className="bg-white">
              <div className="px-4 sm:px-5 py-3 min-h-[62px] flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handlePermissionAction(item.id)}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 rounded-xl py-1"
                >
                  <span className="w-9 h-9 rounded-full bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-display text-xs sm:text-sm font-extrabold text-[#0F172A] group-hover:text-[#0284C7] transition-colors">
                        {item.title}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 text-xs">
                        ·
                      </span>
                      {isGranted ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.statusGranted}</span>
                        </span>
                      ) : isDenied ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.statusDenied}</span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-700">
                          {copy.statusPrompt}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#64748B] leading-snug mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(!isGranted || isNotifRow) && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handlePermissionAction(item.id)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                        isDenied
                          ? 'bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800'
                          : isGranted && isNotifRow
                            ? 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800'
                            : 'bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isDenied || (isGranted && isNotifRow) ? (
                        <ExternalLink className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isBusy
                          ? copy.actionRequesting
                          : isDenied
                            ? copy.actionOpenPhoneSettings
                            : isGranted && isNotifRow
                              ? copy.actionPhoneNotifSettings
                              : copy.actionAllow}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleOpenSettingsDirect(item.id, true)}
                    title={copy.actionOpenPhoneSettings}
                    aria-label={`${copy.actionOpenPhoneSettings}: ${item.title}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isGuideOpen && (
                <div className="px-4 sm:px-5 pb-3.5 pt-2 bg-slate-50/90 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-bold text-[#0F172A]">
                    {copy.settingsGuideTitle(item.title)}
                  </p>
                  <p className="text-xs text-[#475569] leading-relaxed">{getGuideText()}</p>
                  {isNotifRow &&
                    (platform === 'android_chrome' || platform === 'capacitor_android') && (
                      <p className="text-xs font-medium text-[#0F172A] bg-sky-50/80 border border-sky-200/70 rounded-xl px-3 py-2 leading-relaxed">
                        {copy.guideAndroidNotifExtra}
                      </p>
                    )}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void refreshPermissions()}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{copy.actionRecheck}</span>
                    </button>
                    {(platform === 'desktop_chrome' || platform === 'android_chrome') && (
                      <button
                        type="button"
                        onClick={() => void handleCopySettingsLink(item.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-[#334155] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {copiedId === item.id ? copy.copiedNotice : copy.actionCopySiteSettings}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Push Notification Diagnostics & Test Buttons */}
      <div className="px-4 sm:px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-[#0284C7] shrink-0" />
            <h3 className="font-display text-xs font-extrabold text-[#0F172A] truncate">
              {copy.diagSectionTitle}
            </h3>
          </div>
          {pushDiag?.tokenMode && pushDiag.tokenMode !== 'none' && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-100 text-[#0369A1]">
              {pushDiag.tokenMode === 'fcm'
                ? 'FCM'
                : pushDiag.tokenMode === 'webpush_fallback'
                  ? 'WebPush'
                  : 'Local'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="rounded-xl bg-white border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[#64748B] font-medium">{copy.diagPermissionLabel}</span>
            <span
              className={`font-bold ${
                pushDiag?.permission === 'granted'
                  ? 'text-emerald-700'
                  : pushDiag?.permission === 'denied'
                    ? 'text-rose-700'
                    : 'text-amber-700'
              }`}
            >
              {renderPermissionDiagLabel()}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[#64748B] font-medium">{copy.diagServiceWorkerLabel}</span>
            <span
              className={`font-bold ${
                pushDiag?.swStatus === 'active'
                  ? 'text-emerald-700'
                  : pushDiag?.swStatus === 'installing'
                    ? 'text-sky-700'
                    : 'text-slate-600'
              }`}
            >
              {renderSwDiagLabel()}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[#64748B] font-medium shrink-0">{copy.diagFcmTokenLabel}</span>
            <span
              className={`font-mono text-[11px] font-bold truncate ${
                pushDiag?.fcmToken ? 'text-[#0F172A]' : 'text-slate-500'
              }`}
              title={pushDiag?.fcmToken || ''}
            >
              {formattedTokenPreview}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={testingFlow !== null || Boolean(busyId)}
            onClick={() => void handleRunTestNotification(1)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {testingFlow === 1 ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0284C7]" />
            ) : (
              <Send className="w-3.5 h-3.5 text-[#0284C7]" />
            )}
            <span>{testingFlow === 1 ? copy.diagTestingBtn : copy.diagTestFlow1Btn}</span>
          </button>

          <button
            type="button"
            disabled={testingFlow !== null || Boolean(busyId)}
            onClick={() => void handleRunTestNotification(2)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {testingFlow === 2 ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
            ) : (
              <Send className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>{testingFlow === 2 ? copy.diagTestingBtn : copy.diagTestFlow2Btn}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
