import {
  getSystemNotificationPermission,
  isSystemNotificationSupported,
  requestSystemNotificationPermission,
  syncPushSubscriptionWithServer,
} from './notificationService';
import { registerDevicePushToken } from './deviceTokenService';
import {
  connectBluetoothPrinter,
  getCachedPrinterStatus,
  isWebBluetoothSupported,
} from '../utils/bluetoothPrinter';

export type DevicePermissionId =
  | 'geolocation'
  | 'notifications'
  | 'storage'
  | 'audio'
  | 'bluetooth';

export type DevicePermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface DevicePermissionSnapshot {
  id: DevicePermissionId;
  state: DevicePermissionState;
  supported: boolean;
}

export type DevicePlatformKind =
  | 'capacitor_android'
  | 'capacitor_ios'
  | 'android_chrome'
  | 'ios_safari'
  | 'desktop_chrome'
  | 'desktop_other';

export interface CachedGpsCoords {
  lat: number;
  lng: number;
  updatedAt: number;
}

const GPS_CACHE_KEY = 'duluin_last_gps_v1';
const AUDIO_UNLOCKED_KEY = 'duluin_audio_unlocked_v1';
const STORAGE_GRANTED_KEY = 'duluin_storage_persisted_v1';
const PERMISSION_POST_LOGIN_DONE_KEY = 'duluin_post_login_perm_prompted_v1';
const PERMISSION_DISMISSED_PREFIX = 'duluin_perm_dismissed_v1_';
const REGISTER_PERM_SHOWN_ONCE_KEY = 'duluin_register_perm_prompt_shown_v1';
const NOTIF_BANNER_HIDDEN_PREFIX = 'duluin_notif_banner_hidden_v1_';
export const NOTIF_BANNER_CHANGE_EVENT = 'duluin-notif-banner-changed';

interface CapacitorWindowLike {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      NativeSettings?: {
        open?: (opts: Record<string, unknown>) => Promise<void>;
        openAndroid?: (opts: Record<string, unknown>) => Promise<void>;
        openIOS?: (opts: Record<string, unknown>) => Promise<void>;
      };
      App?: {
        openSettings?: () => Promise<void>;
        addListener?: (event: string, cb: (state: { isActive?: boolean }) => void) => { remove?: () => void };
      };
      Geolocation?: {
        checkPermissions?: () => Promise<{ location?: string }>;
        requestPermissions?: () => Promise<{ location?: string }>;
      };
      LocalNotifications?: {
        checkPermissions?: () => Promise<{ display?: string }>;
        requestPermissions?: () => Promise<{ display?: string }>;
      };
      PushNotifications?: {
        checkPermissions?: () => Promise<{ receive?: string }>;
        requestPermissions?: () => Promise<{ receive?: string }>;
      };
    };
  };
}

function getCapacitorBridge(): CapacitorWindowLike['Capacitor'] | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as CapacitorWindowLike).Capacitor;
  if (!cap) return null;
  return cap;
}

export function isCapacitorNativePlatform(): boolean {
  const cap = getCapacitorBridge();
  if (!cap) return false;
  if (typeof cap.isNativePlatform === 'function') {
    return Boolean(cap.isNativePlatform());
  }
  const plat = typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
  return plat === 'android' || plat === 'ios';
}

export function detectDevicePlatform(): DevicePlatformKind {
  if (typeof navigator === 'undefined') return 'desktop_other';
  const ua = navigator.userAgent || '';
  const cap = getCapacitorBridge();
  const isNative = isCapacitorNativePlatform();
  const capPlat = typeof cap?.getPlatform === 'function' ? cap.getPlatform() : '';

  if (isNative) {
    if (capPlat === 'ios' || /iPhone|iPad|iPod/i.test(ua)) return 'capacitor_ios';
    return 'capacitor_android';
  }
  if (/Android/i.test(ua)) return 'android_chrome';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios_safari';
  if (/Chrome|Edg|Brave|OPR/i.test(ua)) return 'desktop_chrome';
  return 'desktop_other';
}

export function getCachedGpsCoords(maxAgeMs = 15 * 60 * 1000): CachedGpsCoords | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(GPS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGpsCoords;
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lng === 'number' &&
      typeof parsed?.updatedAt === 'number' &&
      Date.now() - parsed.updatedAt <= maxAgeMs
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedGpsCoords(lat: number, lng: number): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: CachedGpsCoords = { lat, lng, updatedAt: Date.now() };
    window.localStorage.setItem(GPS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function markAudioPermissionUnlocked(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(AUDIO_UNLOCKED_KEY, '1');
  } catch {
    // Ignore
  }
}

export function isAudioPermissionUnlocked(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(AUDIO_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPostLoginPermissionsHandled(roleKey: string): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(PERMISSION_POST_LOGIN_DONE_KEY, roleKey);
  } catch {
    // Ignore
  }
}

export function wasPostLoginPermissionsHandled(roleKey: string): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  try {
    return window.sessionStorage.getItem(PERMISSION_POST_LOGIN_DONE_KEY) === roleKey;
  } catch {
    return false;
  }
}

export function clearPostLoginPermissionsHandled(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(PERMISSION_POST_LOGIN_DONE_KEY);
  } catch {
    // Ignore
  }
}

export function isNotificationBannerHidden(role: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage?.getItem(`${NOTIF_BANNER_HIDDEN_PREFIX}all`) === '1' ||
      window.localStorage?.getItem(`${NOTIF_BANNER_HIDDEN_PREFIX}${role}`) === '1'
    );
  } catch {
    return false;
  }
}

export function hideNotificationBanner(role = 'all', hideAll = false): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(`${NOTIF_BANNER_HIDDEN_PREFIX}${role}`, '1');
    if (hideAll) {
      window.localStorage?.setItem(`${NOTIF_BANNER_HIDDEN_PREFIX}all`, '1');
    }
  } catch {
    // Ignore
  }
  try {
    window.dispatchEvent(new CustomEvent(NOTIF_BANNER_CHANGE_EVENT, { detail: { role, hideAll } }));
  } catch {
    // Ignore
  }
}

export function isPostLoginPermissionsDismissed(role: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage?.getItem(`${PERMISSION_DISMISSED_PREFIX}all`) === '1' ||
      window.localStorage?.getItem(`${PERMISSION_DISMISSED_PREFIX}${role}`) === '1'
    );
  } catch {
    return false;
  }
}

export function dismissPostLoginPermissions(role: string, alsoHideBanners = true): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(`${PERMISSION_DISMISSED_PREFIX}${role}`, '1');
  } catch {
    // Ignore
  }
  markPostLoginPermissionsHandled(role);
  if (alsoHideBanners) {
    hideNotificationBanner(role, true);
  }
}

export function hasShownRegisterPermissionPromptOnce(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage?.getItem(REGISTER_PERM_SHOWN_ONCE_KEY) === '1' ||
      window.localStorage?.getItem(`${PERMISSION_DISMISSED_PREFIX}all`) === '1' ||
      window.localStorage?.getItem(`${PERMISSION_DISMISSED_PREFIX}consumer`) === '1'
    );
  } catch {
    return false;
  }
}

export function markRegisterPermissionPromptShownOnce(hideBanners = false): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(REGISTER_PERM_SHOWN_ONCE_KEY, '1');
  } catch {
    // Ignore
  }
  if (hideBanners) {
    hideNotificationBanner('all', true);
  }
}

export function dismissRegisterPermissionPromptForever(hideBanners = true): void {
  markRegisterPermissionPromptShownOnce(hideBanners);
  dismissPostLoginPermissions('all', hideBanners);
  dismissPostLoginPermissions('consumer', hideBanners);
}

export async function checkGeolocationPermissionState(): Promise<DevicePermissionState> {
  if (typeof navigator === 'undefined') return 'unsupported';
  const cap = getCapacitorBridge();
  if (isCapacitorNativePlatform() && cap?.Plugins?.Geolocation?.checkPermissions) {
    try {
      const res = await cap.Plugins.Geolocation.checkPermissions();
      if (res?.location === 'granted') return 'granted';
      if (res?.location === 'denied') return 'denied';
      return 'prompt';
    } catch {
      // Fallback to browser check
    }
  }
  if (!navigator.geolocation) return 'unsupported';
  if (typeof navigator.permissions?.query === 'function') {
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    } catch {
      // Safari/older browsers may not support permissions.query('geolocation')
    }
  }
  return getCachedGpsCoords(24 * 60 * 60 * 1000) ? 'granted' : 'prompt';
}

export async function checkNotificationPermissionState(): Promise<DevicePermissionState> {
  const cap = getCapacitorBridge();
  if (isCapacitorNativePlatform()) {
    try {
      if (cap?.Plugins?.PushNotifications?.checkPermissions) {
        const res = await cap.Plugins.PushNotifications.checkPermissions();
        if (res?.receive === 'granted') return 'granted';
        if (res?.receive === 'denied') return 'denied';
        return 'prompt';
      }
      if (cap?.Plugins?.LocalNotifications?.checkPermissions) {
        const res = await cap.Plugins.LocalNotifications.checkPermissions();
        if (res?.display === 'granted') return 'granted';
        if (res?.display === 'denied') return 'denied';
        return 'prompt';
      }
    } catch {
      // Fallback to Web Notification API
    }
  }
  if (!isSystemNotificationSupported()) return 'unsupported';
  const perm = getSystemNotificationPermission();
  if (perm === 'granted') return 'granted';
  if (perm === 'denied') return 'denied';
  if (perm === 'default') return 'prompt';
  return 'unsupported';
}

export async function checkStoragePermissionState(): Promise<DevicePermissionState> {
  if (typeof navigator === 'undefined') return 'unsupported';
  if (navigator.storage?.persisted) {
    try {
      const persisted = await navigator.storage.persisted();
      if (persisted) return 'granted';
      if (typeof window !== 'undefined' && window.localStorage?.getItem(STORAGE_GRANTED_KEY) === '1') {
        return 'granted';
      }
      return 'prompt';
    } catch {
      return 'prompt';
    }
  }
  if (typeof window !== 'undefined' && 'localStorage' in window) {
    return 'granted';
  }
  return 'unsupported';
}

export async function checkAudioPermissionState(): Promise<DevicePermissionState> {
  if (typeof window === 'undefined') return 'unsupported';
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return 'unsupported';
  return isAudioPermissionUnlocked() ? 'granted' : 'prompt';
}

export async function checkBluetoothPermissionState(): Promise<DevicePermissionState> {
  try {
    if (!isWebBluetoothSupported()) return 'unsupported';
    const cached = getCachedPrinterStatus();
    if (cached.connected) return 'granted';
    const nav = navigator as Navigator & {
      bluetooth?: { getDevices?: () => Promise<Array<{ id?: string }>> };
    };
    if (typeof nav.bluetooth?.getDevices === 'function') {
      const devices = await nav.bluetooth.getDevices();
      if (Array.isArray(devices) && devices.length > 0) {
        return 'granted';
      }
    }
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function inspectAllDevicePermissions(options?: {
  includeBluetooth?: boolean;
}): Promise<Record<DevicePermissionId, DevicePermissionSnapshot>> {
  const includeBt = options?.includeBluetooth ?? isWebBluetoothSupported();
  const [geo, notif, storage, audio, bt] = await Promise.all([
    checkGeolocationPermissionState(),
    checkNotificationPermissionState(),
    checkStoragePermissionState(),
    checkAudioPermissionState(),
    includeBt ? checkBluetoothPermissionState() : Promise.resolve<DevicePermissionState>('unsupported'),
  ]);

  return {
    geolocation: { id: 'geolocation', state: geo, supported: geo !== 'unsupported' },
    notifications: { id: 'notifications', state: notif, supported: notif !== 'unsupported' },
    storage: { id: 'storage', state: storage, supported: storage !== 'unsupported' },
    audio: { id: 'audio', state: audio, supported: audio !== 'unsupported' },
    bluetooth: { id: 'bluetooth', state: bt, supported: bt !== 'unsupported' },
  };
}

export async function requestGeolocationPermission(): Promise<DevicePermissionState> {
  const cap = getCapacitorBridge();
  if (isCapacitorNativePlatform() && cap?.Plugins?.Geolocation?.requestPermissions) {
    try {
      await cap.Plugins.Geolocation.requestPermissions();
    } catch {
      // Continue to browser geolocation request
    }
  }
  try {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'unsupported';
    }
  } catch {
    return 'unsupported';
  }
  return new Promise<DevicePermissionState>((resolve) => {
    let settled = false;
    const finish = (state: DevicePermissionState) => {
      if (settled) return;
      settled = true;
      resolve(state);
    };
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          saveCachedGpsCoords(pos.coords.latitude, pos.coords.longitude);
          finish('granted');
        },
        async (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            finish('denied');
            return;
          }
          const checked = await checkGeolocationPermissionState().catch(
            () => 'prompt' as DevicePermissionState
          );
          finish(checked);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    } catch {
      void checkGeolocationPermissionState()
        .then((checked) => finish(checked))
        .catch(() => finish('denied'));
    }
  });
}

export async function requestNotificationPermissionAndSync(pushContext?: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
}): Promise<DevicePermissionState> {
  const cap = getCapacitorBridge();
  if (isCapacitorNativePlatform()) {
    try {
      if (cap?.Plugins?.PushNotifications?.requestPermissions) {
        await cap.Plugins.PushNotifications.requestPermissions();
      } else if (cap?.Plugins?.LocalNotifications?.requestPermissions) {
        await cap.Plugins.LocalNotifications.requestPermissions();
      }
    } catch {
      // Continue to Web Notification API
    }
  }
  const result = await requestSystemNotificationPermission();
  if (result === 'granted') {
    await syncPushSubscriptionWithServer(
      pushContext || { role: 'consumer' }
    ).catch(() => false);
    await registerDevicePushToken({
      role: pushContext?.role || 'consumer',
      token: pushContext?.token,
      storeId: pushContext?.storeId,
      phone: pushContext?.phone,
      trackedReceipts: pushContext?.trackedReceipts,
      promptIfDefault: false,
    }).catch(() => ({ ok: false, permission: result }));
  }
  return await checkNotificationPermissionState();
}

export async function requestPersistentStoragePermission(): Promise<DevicePermissionState> {
  if (typeof navigator === 'undefined') return 'unsupported';
  if (navigator.storage?.persist) {
    try {
      const granted = await navigator.storage.persist();
      if (granted) {
        try {
          window.localStorage?.setItem(STORAGE_GRANTED_KEY, '1');
        } catch {
          // ignore
        }
        return 'granted';
      }
      // Browser granted storage access via standard API even if strict persistence wasn't elevated
      try {
        window.localStorage?.setItem(STORAGE_GRANTED_KEY, '1');
        return 'granted';
      } catch {
        return 'prompt';
      }
    } catch {
      return 'prompt';
    }
  }
  return typeof window !== 'undefined' && 'localStorage' in window ? 'granted' : 'unsupported';
}

export async function requestAndUnlockAudioPermission(playTestTone = true): Promise<DevicePermissionState> {
  if (typeof window === 'undefined') return 'unsupported';
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return 'unsupported';

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (playTestTone) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
    markAudioPermissionUnlocked();
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function requestBluetoothPermission(): Promise<DevicePermissionState> {
  if (!isWebBluetoothSupported()) return 'unsupported';
  const res = await connectBluetoothPrinter();
  if (res.ok) return 'granted';
  if (res.mode === 'unsupported') return 'unsupported';
  return await checkBluetoothPermissionState();
}

export async function requestSingleDevicePermission(
  id: DevicePermissionId,
  pushContext?: {
    role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
    token?: string | null;
    storeId?: number | null;
    phone?: string;
    trackedReceipts?: string[];
  }
): Promise<DevicePermissionState> {
  if (id === 'geolocation') return await requestGeolocationPermission();
  if (id === 'notifications') return await requestNotificationPermissionAndSync(pushContext);
  if (id === 'storage') return await requestPersistentStoragePermission();
  if (id === 'audio') return await requestAndUnlockAudioPermission(true);
  if (id === 'bluetooth') return await requestBluetoothPermission();
  return 'unsupported';
}

export async function requestAllOptimalAppPermissions(pushContext?: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
}): Promise<Record<DevicePermissionId, DevicePermissionSnapshot>> {
  // Kick off local/gesture-sensitive permissions immediately on click
  const storagePromise = requestPersistentStoragePermission().catch(() => 'prompt' as const);
  const audioPromise = requestAndUnlockAudioPermission(false).catch(() => 'prompt' as const);
  const notifPromise = requestNotificationPermissionAndSync(pushContext).catch(
    () => 'prompt' as const
  );

  await Promise.all([storagePromise, audioPromise, notifPromise]);
  await requestGeolocationPermission().catch(() => 'prompt' as const);

  return await inspectAllDevicePermissions({ includeBluetooth: true });
}

/**
 * Attempts to open the device's native app permission settings when running inside
 * an Android/iOS native wrapper (Capacitor) or returns `'guide'` so the UI can
 * present the exact device-specific permission settings instructions & shortcut.
 */
export async function openDevicePermissionSettings(
  permissionId?: DevicePermissionId
): Promise<'opened_native' | 'guide'> {
  const cap = getCapacitorBridge();
  const isNative = isCapacitorNativePlatform();

  if (isNative && cap) {
    try {
      const nativeSettings = cap.Plugins?.NativeSettings;
      if (nativeSettings?.openAndroid) {
        const androidOption =
          permissionId === 'notifications' ? 'app_notification' : 'application_details';
        await nativeSettings.openAndroid({ option: androidOption });
        return 'opened_native';
      }
      if (nativeSettings?.openIOS) {
        await nativeSettings.openIOS({ option: 'app' });
        return 'opened_native';
      }
      if (nativeSettings?.open) {
        await nativeSettings.open({
          optionAndroid:
            permissionId === 'notifications' ? 'app_notification' : 'application_details',
          optionIOS: 'app',
        });
        return 'opened_native';
      }
      if (cap.Plugins?.App?.openSettings) {
        await cap.Plugins.App.openSettings();
        return 'opened_native';
      }
    } catch {
      // Fall through to Android intent / guide
    }

    const plat = detectDevicePlatform();
    if (plat === 'capacitor_android' && typeof window !== 'undefined') {
      try {
        window.location.href =
          permissionId === 'notifications'
            ? 'intent:#Intent;action=android.settings.APP_NOTIFICATION_SETTINGS;S.android.provider.extra.APP_PACKAGE=com.smartbabyassistant.app;end'
            : 'intent:#Intent;action=android.settings.APPLICATION_DETAILS_SETTINGS;data=package:com.smartbabyassistant.app;end';
        return 'opened_native';
      } catch {
        // Fall back to guide
      }
    }
  }

  return 'guide';
}

export async function openPhoneNotificationSettings(pushContext?: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
}): Promise<{
  state: DevicePermissionState;
  settingsOutcome: 'opened_native' | 'guide';
}> {
  const current = await checkNotificationPermissionState();
  let nextState = current;

  if (current === 'prompt') {
    nextState = await requestNotificationPermissionAndSync(pushContext);
  } else if (current === 'granted') {
    await registerDevicePushToken({
      role: pushContext?.role || 'consumer',
      token: pushContext?.token,
      storeId: pushContext?.storeId,
      phone: pushContext?.phone,
      trackedReceipts: pushContext?.trackedReceipts,
      promptIfDefault: false,
    }).catch(() => ({ ok: false, permission: 'granted' as const }));
  }

  const settingsOutcome = await openDevicePermissionSettings('notifications');
  return { state: nextState, settingsOutcome };
}

export function getChromeSiteSettingsUrl(permissionId?: DevicePermissionId): string {
  if (typeof window === 'undefined') {
    return permissionId === 'notifications'
      ? 'chrome://settings/content/notifications'
      : 'chrome://settings/content';
  }
  if (permissionId === 'notifications') {
    return `chrome://settings/content/siteDetails?site=${encodeURIComponent(window.location.origin)}`;
  }
  return `chrome://settings/content/siteDetails?site=${encodeURIComponent(window.location.origin)}`;
}

export function shouldPromptPostLoginPermissions(
  snapshots: Record<DevicePermissionId, DevicePermissionSnapshot>,
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer'
): boolean {
  const coreIds: DevicePermissionId[] = ['geolocation', 'notifications', 'storage', 'audio'];
  if (role === 'staff' || role === 'owner') {
    // Only require bluetooth prompt if browser supports Web Bluetooth
    if (snapshots.bluetooth.supported && snapshots.bluetooth.state !== 'granted') {
      // Bluetooth pairing is optional unless user wants printer, don't force if core are all granted
    }
  }
  return coreIds.some((id) => snapshots[id].supported && snapshots[id].state !== 'granted');
}
