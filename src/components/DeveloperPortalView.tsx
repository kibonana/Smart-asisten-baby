import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  Edit3,
  Film,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  Users,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import {
  CURRENT_APP_VERSION,
  CURRENT_APP_VERSION_CODE,
} from '../config/appVersion';
import {
  AD_SUBSCRIPTION_PLANS,
  applyDiscountToAmount,
  buildAdPlanOptions,
  buildSubscriptionPlanOptions,
  computePackageFinalPrice,
  DEFAULT_PRICING_CONFIG,
  ensureCompletePricingConfig,
  formatRupiah,
  SUBSCRIPTION_PLAN_IDS,
  SUBSCRIPTION_PLANS,
} from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import { DEVELOPER_PORTAL_COPY } from '../i18n/dictionaries/developerPortal';
import {
  exportDeveloperBackupJson,
  getDevMediaBlobsForRestore,
  importDeveloperBackupJson,
  loadDeveloperDeviceSnapshot,
  recordLocalDeveloperActivity,
  revokeDevMediaUrls,
  syncDeveloperDataToDevice,
} from '../storage/developerDeviceDb';
import {
  loadCachedPricingConfig,
  saveCachedPricingConfig,
} from '../storage/salesDeviceDb';
import { safeFetchJson, safeParseJsonResponse } from '../services/apiClient';
import { authenticateDeveloperAccount, toFriendlyAuthError } from '../services/authService';
import { isFirebaseConfigured } from '../services/firebase';
import {
  approveStoreRequestInFirestore,
  assignStoreAdPlanInFirestore,
  createSalesAccountInFirestore,
  deleteStoreWithSubcollectionsFromFirestore,
  fetchAppVersionInfoFromFirestore,
  fetchDeveloperAdsFromFirestore,
  fetchPricingConfigFromFirestore,
  listSalesAccountsFromFirestore,
  listStoreRequestsFromFirestore,
  listStoresFromFirestore,
  registerStoreInFirestore,
  rejectStoreRequestInFirestore,
  renewStoreInFirestore,
  stopStoreSubscriptionInFirestore,
  subscribeAllStoreRequestsInFirestore,
  subscribePricingConfigInFirestore,
  subscribeSalesAccountsInFirestore,
  subscribeStoresInFirestore,
  syncStoreCredentialVerifierToFirestore,
  toggleStoreActiveInFirestore,
  updateSalesAccountPasswordInFirestore,
  updateSalesAccountStatusInFirestore,
  updateStoreAdminInFirestore,
  upsertAppVersionInfoInFirestore,
  upsertDeveloperAdInFirestore,
  upsertPricingConfigInFirestore,
  upsertStoreInFirestore,
} from '../services/firestoreSync';
import type {
  AdBannerRecord,
  AdOwnerType,
  AdVideoRecord,
  DeveloperStateRecord,
  DeveloperStoreBackupRow,
  DevTab,
  DiscountType,
  PlanDiscountType,
  PlanPackageConfig,
  PricingConfigRecord,
  SalesAccountRecord,
  StoreAdminRecord,
  StorePublicInfo,
  StoreRegistrationRequestRecord,
  SubscriptionPlanId,
} from '../types';
import {
  StoreRegistrationForm,
  type UnifiedStoreRegistrationPayload,
} from './StoreRegistrationForm';
import { VideoAdsManager } from './VideoAdsManager';

interface DeveloperPortalViewProps {
  initialDevToken?: string | null;
  onBackHome: () => void;
  onLogoutDeveloper?: () => void;
  onStoresChanged: (newlyRegisteredStore?: StorePublicInfo) => void;
  onAdsChanged?: () => void;
  onAppVersionUpdated?: () => void;
}

type PostPlanStep = 'form' | 'plan' | 'ads_prompt' | 'ads_store_plan';
type DevMenuGroup = 'stores' | 'sales' | 'ads_data';

const DEV_GROUP_LABELS: Record<
  string,
  {
    stores: string;
    sales: string;
    adsData: string;
    systemTools: string;
  }
> = {
  id: {
    stores: 'Toko & Antrean',
    sales: 'Sales & Langganan',
    adsData: 'Iklan & Kelola Data',
    systemTools: 'Alat Sistem & APK',
  },
  zh: {
    stores: '门店与审核',
    sales: '销售与订阅',
    adsData: '广告与数据管理',
    systemTools: '系统与 APK 工具',
  },
  en: {
    stores: 'Stores & Queue',
    sales: 'Sales & Plans',
    adsData: 'Ads & Data',
    systemTools: 'System & APK Tools',
  },
  pt: {
    stores: 'Lojas e Fila',
    sales: 'Vendas e Planos',
    adsData: 'Anúncios e Dados',
    systemTools: 'Sistema e APK',
  },
  ms: {
    stores: 'Kedai & Giliran',
    sales: 'Jualan & Langganan',
    adsData: 'Iklan & Data',
    systemTools: 'Alat Sistem & APK',
  },
};

function formatFriendlyDevError(
  err: unknown,
  fallback: string,
  permissionMsgFn: (path?: string) => string,
  trFn: (raw: string) => string
): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('insufficient permissions')) {
          return permissionMsgFn(parsed.path);
        }
        return trFn(parsed.error);
      }
    } catch {
      // fall through
    }
  }
  return trFn(raw);
}

export const DeveloperPortalView: React.FC<DeveloperPortalViewProps> = ({
  initialDevToken = null,
  onBackHome,
  onLogoutDeveloper,
  onStoresChanged,
  onAdsChanged,
  onAppVersionUpdated,
}) => {
  const {
    language,
    tr,
    getPlanLabel,
    getAdDurationLabel,
    formatDateLocalized,
    formatDateTimeLocalized,
  } = useI18n();
  const copy = DEVELOPER_PORTAL_COPY[language] || DEVELOPER_PORTAL_COPY.id;
  const copyRef = React.useRef(copy);
  copyRef.current = copy;
  const trRef = React.useRef(tr);
  trRef.current = tr;

  const formatAdStatus = (store: StoreAdminRecord): string => {
    if (store.adMode === 'store' && store.isAdPackageValid) {
      const configuredAd = buildAdPlanOptions(pricingConfig).find((p) => p.id === store.adPlan);
      const fallbackPlan =
        configuredAd?.label ||
        AD_SUBSCRIPTION_PLANS.find((p) => p.id === store.adPlan)?.label ||
        copy.cardActiveStatus;
      const planLabel = configuredAd?.hasCustomName
        ? configuredAd.label
        : store.adPlan
          ? getPlanLabel(store.adPlan, fallbackPlan)
          : copy.cardActiveStatus;
      return copy.adStatusStoreActive(planLabel, formatDateLocalized(store.adEndAt));
    }
    if (store.adMode === 'store' && !store.isAdPackageValid) {
      return copy.adStatusStoreExpired;
    }
    if (store.adMode === 'developer') {
      return copy.adStatusDevActive;
    }
    return copy.adStatusUnset;
  };

  // In-memory developer token only
  const [devToken, setDevToken] = useState<string | null>(initialDevToken);
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (initialDevToken) {
      setDevToken(initialDevToken);
    }
  }, [initialDevToken]);

  const [activeTab, setActiveTab] = useState<DevTab>('pelanggan');
  const [showSystemTools, setShowSystemTools] = useState(false);
  const [stores, setStores] = useState<StoreAdminRecord[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [lastActivity, setLastActivity] = useState<DeveloperStateRecord | null>(null);
  const [lastDeviceSyncedAt, setLastDeviceSyncedAt] = useState<string>('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Register New Store Flow (Unified Form shared with Sales)
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Renew Expired/Stopped Store Flow (Pre-filled Form -> Subscription Plan -> Paid Ads Prompt -> Iklan Toko / Pengembang)
  const [renewTarget, setRenewTarget] = useState<StoreAdminRecord | null>(null);
  const [renewName, setRenewName] = useState('');
  const [renewUserId, setRenewUserId] = useState('');
  const [renewPassword, setRenewPassword] = useState('');
  const [renewOwnerUserId, setRenewOwnerUserId] = useState('');
  const [renewOwnerPassword, setRenewOwnerPassword] = useState('');
  const [renewStep, setRenewStep] = useState<PostPlanStep>('form');
  const [renewSubmitting, setRenewSubmitting] = useState(false);

  // Store Ad Config Modal inside Iklan Berbayar tab
  const [adConfigTarget, setAdConfigTarget] = useState<StoreAdminRecord | null>(null);
  const [adSaving, setAdSaving] = useState(false);

  // Edit Store Modal
  const [editTarget, setEditTarget] = useState<StoreAdminRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editUserId, setEditUserId] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editOwnerUserId, setEditOwnerUserId] = useState('');
  const [editNewOwnerPassword, setEditNewOwnerPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Delete Consumer/Store Search & Confirmation
  const [deleteSearch, setDeleteSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StoreAdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pricing & Discount Config (app_config/pricing_config)
  const [pricingConfig, setPricingConfig] = useState<PricingConfigRecord>(() =>
    loadCachedPricingConfig()
  );
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [pricingDraft, setPricingDraft] = useState<PricingConfigRecord>(() =>
    ensureCompletePricingConfig(DEFAULT_PRICING_CONFIG)
  );
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingError, setPricingError] = useState('');

  // Sales Accounts & Store Requests Queue (Firestore)
  const [salesAccounts, setSalesAccounts] = useState<SalesAccountRecord[]>([]);
  const [showCreateSalesForm, setShowCreateSalesForm] = useState(false);
  const [newSalesUserId, setNewSalesUserId] = useState('');
  const [newSalesPassword, setNewSalesPassword] = useState('');
  const [newSalesName, setNewSalesName] = useState('');
  const [newSalesRegion, setNewSalesRegion] = useState('');
  const [creatingSales, setCreatingSales] = useState(false);
  const [salesActionBusyId, setSalesActionBusyId] = useState<string | null>(null);
  const [resetSalesTarget, setResetSalesTarget] = useState<SalesAccountRecord | null>(null);
  const [resetSalesPassword, setResetSalesPassword] = useState('');
  const [resettingSalesPass, setResettingSalesPass] = useState(false);

  const [storeRequests, setStoreRequests] = useState<StoreRegistrationRequestRecord[]>([]);
  const [requestFilter, setRequestFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending'
  );
  const [approveModalTarget, setApproveModalTarget] =
    useState<StoreRegistrationRequestRecord | null>(null);
  const [approveSubPlan, setApproveSubPlan] = useState<SubscriptionPlanId>('3_months');
  const [approveAdMode, setApproveAdMode] = useState<AdOwnerType>('developer');
  const [approveAdPlan, setApproveAdPlan] = useState<SubscriptionPlanId>('3_months');
  const [approveDiscountType, setApproveDiscountType] = useState<DiscountType>('none');
  const [approveDiscountVal, setApproveDiscountVal] = useState('0');
  const [approvePaymentNote, setApprovePaymentNote] = useState('');
  const [approvingReqId, setApprovingReqId] = useState<string | null>(null);

  const [rejectModalTarget, setRejectModalTarget] =
    useState<StoreRegistrationRequestRecord | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [rejectingReq, setRejectingReq] = useState(false);
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');

  // Global APK Version & Auto-Update Config (app_config/version_info in Firestore)
  const [showAppVersionModal, setShowAppVersionModal] = useState(false);
  const [appVerLoading, setAppVerLoading] = useState(false);
  const [appVerSaving, setAppVerSaving] = useState(false);
  const [appVerLatest, setAppVerLatest] = useState(CURRENT_APP_VERSION);
  const [appVerCode, setAppVerCode] = useState(String(CURRENT_APP_VERSION_CODE));
  const [appVerApkUrl, setAppVerApkUrl] = useState('');
  const [appVerNotes, setAppVerNotes] = useState('');
  const [appVerForce, setAppVerForce] = useState(false);
  const [appVerError, setAppVerError] = useState('');

  const openAppVersionModal = async () => {
    setShowAppVersionModal(true);
    setAppVerError('');
    setAppVerLoading(true);
    try {
      const existing = await fetchAppVersionInfoFromFirestore();
      if (existing) {
        setAppVerLatest(existing.latest_version);
        setAppVerCode(String(existing.version_code));
        setAppVerApkUrl(existing.apk_download_url);
        setAppVerNotes(existing.release_notes);
        setAppVerForce(existing.force_update);
      } else {
        setAppVerLatest(CURRENT_APP_VERSION);
        setAppVerCode(String(CURRENT_APP_VERSION_CODE));
        setAppVerApkUrl('');
        setAppVerNotes('');
        setAppVerForce(false);
      }
    } catch (err: unknown) {
      setAppVerError(
        err instanceof Error ? tr(err.message) : copy.errLoadVersion
      );
    } finally {
      setAppVerLoading(false);
    }
  };

  const handleSaveAppVersionConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppVerError('');
    setAppVerSaving(true);
    try {
      const saved = await upsertAppVersionInfoInFirestore({
        latest_version: appVerLatest.trim(),
        version_code: Number(appVerCode),
        apk_download_url: appVerApkUrl.trim(),
        release_notes: appVerNotes.trim(),
        force_update: appVerForce,
      });
      setShowAppVersionModal(false);
      setNotice({
        type: 'ok',
        text: copy.okSaveApkVersion(saved.latest_version, saved.version_code),
      });
      await recordActivity(
        activeTab,
        copy.actUpdateApk(saved.latest_version, saved.version_code)
      );
      onAppVersionUpdated?.();
    } catch (err: unknown) {
      setAppVerError(
        err instanceof Error ? tr(err.message) : copy.errSaveApkVersion
      );
    } finally {
      setAppVerSaving(false);
    }
  };

  const syncDevPortal = useCallback(
    async (token: string, options?: { isInitialLoginSync?: boolean }) => {
      setLoadingStores(true);
      try {
        const localSnap = await loadDeveloperDeviceSnapshot().catch(() => null);

        const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;

        if (token === 'offline-dev') {
          let resolvedStores = localSnap?.stores || [];
          if (isFirebaseConfigured && isOnlineNow) {
            const fsStores = await listStoresFromFirestore().catch(() => null);
            if (fsStores !== null) {
              resolvedStores = fsStores;
            }
            const fsDevAds = await fetchDeveloperAdsFromFirestore().catch(() => ({
              videos: [] as AdVideoRecord[],
              banners: [] as AdBannerRecord[],
            }));
            await syncDeveloperDataToDevice({
              stores: resolvedStores,
              storeBackupRows: localSnap?.storeBackupRows || [],
              videos: fsDevAds.videos.length > 0 ? fsDevAds.videos : localSnap?.videos || [],
              banners: fsDevAds.banners.length > 0 ? fsDevAds.banners : localSnap?.banners || [],
              state: localSnap?.state,
            }).catch(() => {});
          }
          setStores(resolvedStores);
          setLastDeviceSyncedAt(localSnap?.lastSyncedAt || '');
          if (options?.isInitialLoginSync && localSnap?.state?.lastTab) {
            setActiveTab(localSnap.state.lastTab);
          }
          setLastActivity(
            localSnap?.state?.lastActivityText
              ? localSnap.state
              : {
                  lastTab: localSnap?.state?.lastTab || 'pelanggan',
                  lastActivityText: copyRef.current.actOfflineLogin,
                  lastUpdatedAt: new Date().toISOString(),
                }
          );
          return;
        }

        const syncRes = await safeFetchJson<{
          stores?: StoreAdminRecord[];
          videos?: AdVideoRecord[];
          banners?: AdBannerRecord[];
          state?: DeveloperStateRecord;
          storeBackupRows?: DeveloperStoreBackupRow[];
          error?: string;
        }>('/api/dev/sync', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!syncRes.backendAvailable) {
          const fsStores =
            isFirebaseConfigured && isOnlineNow
              ? await listStoresFromFirestore().catch(() => null)
              : null;
          const resolvedStores = fsStores ?? localSnap?.stores ?? [];
          setStores(resolvedStores);
          if (localSnap?.state) {
            setLastActivity(localSnap.state);
          }
          return;
        }
        if (syncRes.status === 401) {
          setDevToken(null);
          setAuthError(copyRef.current.errSessionExpired);
          return;
        }
        if (!syncRes.ok || !syncRes.data) {
          throw new Error(syncRes.error || copyRef.current.errSyncDev);
        }
        const data = syncRes.data;

        let serverStores = (data.stores || []) as StoreAdminRecord[];
        let serverVideos = (data.videos || []) as AdVideoRecord[];
        let serverBanners = (data.banners || []) as AdBannerRecord[];
        let serverState = data.state as DeveloperStateRecord | undefined;
        let serverBackupRows = (data.storeBackupRows || []) as DeveloperStoreBackupRow[];

        // Auto-restore missing registered stores & dev media from Developer device IndexedDB
        const serverUserIds = new Set(
          serverStores.map((s) => s.userId.trim().toLowerCase())
        );
        const missingBackupRows = (localSnap?.storeBackupRows || []).filter(
          (r) =>
            typeof r?.user_id === 'string' &&
            r.user_id.trim() !== '' &&
            !serverUserIds.has(r.user_id.trim().toLowerCase())
        );
        const hasServerMedia = serverVideos.length > 0 || serverBanners.length > 0;
        const hasLocalMedia =
          Boolean(localSnap) &&
          (localSnap!.videos.length > 0 || localSnap!.banners.length > 0);
        const shouldRestoreMedia = Boolean(options?.isInitialLoginSync) && !hasServerMedia && hasLocalMedia;

        if (missingBackupRows.length > 0 || shouldRestoreMedia) {
          const restoreRes = await fetch('/api/dev/restore-snapshot', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              storeBackupRows: missingBackupRows,
              state: localSnap?.state,
            }),
          });

          if (shouldRestoreMedia) {
            const localBlobs = await getDevMediaBlobsForRestore();
            for (const vid of localBlobs.videos) {
              await fetch(`/api/dev/ads/upload/${vid.slotNumber}`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': vid.mimeType || 'video/mp4',
                  'X-Duration-Seconds': String(vid.durationSeconds || 10),
                  'X-Package-Months': String(vid.packageMonths || 3),
                  'X-Brand-Name': encodeURIComponent(vid.brandName || ''),
                  ...(vid.expiresAt ? { 'X-Expires-At': vid.expiresAt } : {}),
                },
                body: vid.blob,
              }).catch(() => {});
            }
            for (const ban of localBlobs.banners) {
              await fetch(`/api/dev/ads/banners/upload/${ban.slotNumber}`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': ban.mimeType || 'image/jpeg',
                  'X-Package-Months': String(ban.packageMonths || 3),
                  'X-Brand-Name': encodeURIComponent(ban.brandName || ''),
                  ...(ban.expiresAt ? { 'X-Expires-At': ban.expiresAt } : {}),
                },
                body: ban.blob,
              }).catch(() => {});
            }
          }

          if (restoreRes.ok) {
            const refreshedRes = await fetch('/api/dev/sync', {
              headers: { Authorization: `Bearer ${token}` },
            });
            const refreshedParsed = await safeParseJsonResponse<{
              stores?: StoreAdminRecord[];
              videos?: AdVideoRecord[];
              banners?: AdBannerRecord[];
              state?: DeveloperStateRecord;
              storeBackupRows?: DeveloperStoreBackupRow[];
            }>(refreshedRes);
            if (refreshedRes.ok && refreshedParsed.isJson && refreshedParsed.data) {
              const refreshed = refreshedParsed.data;
              serverStores = refreshed.stores || [];
              serverVideos = refreshed.videos || [];
              serverBanners = refreshed.banners || [];
              serverState = refreshed.state;
              serverBackupRows = refreshed.storeBackupRows || [];
            }
            if (missingBackupRows.length > 0 || shouldRestoreMedia) {
              setNotice({
                type: 'ok',
                text: copyRef.current.okAutoRestored,
              });
            }
          }
        }

        if (isFirebaseConfigured) {
          const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
          if (isOnlineNow) {
            const fsStores = await listStoresFromFirestore().catch(() => []);
            if (fsStores.length > 0 && serverStores.length === 0) {
              serverStores = fsStores;
            } else if (fsStores.length > 0) {
              const serverById = new Map(serverStores.map((s) => [s.id, s]));
              for (const fsStore of fsStores) {
                if (!serverById.has(fsStore.id)) {
                  serverStores.push(fsStore);
                }
              }
              serverStores.sort((a, b) => a.id - b.id);
            }

            for (const s of serverStores) {
              if (!s.isTrial && s.id !== 999901 && s.isRegistered) {
                void upsertStoreInFirestore(s).catch(() => {});
              }
            }

            if (serverVideos.length === 0 && serverBanners.length === 0) {
              const fsDevAds = await fetchDeveloperAdsFromFirestore().catch(() => ({
                videos: [] as AdVideoRecord[],
                banners: [] as AdBannerRecord[],
              }));
              if (fsDevAds.videos.length > 0) serverVideos = fsDevAds.videos;
              if (fsDevAds.banners.length > 0) serverBanners = fsDevAds.banners;
            } else {
              for (const v of serverVideos) {
                void upsertDeveloperAdInFirestore('video', v).catch(() => {});
              }
              for (const b of serverBanners) {
                void upsertDeveloperAdInFirestore('banner', b).catch(() => {});
              }
            }
          }
        }

        setStores(serverStores);
        if (options?.isInitialLoginSync) {
          const activeRegistered = serverStores.find(
            (s) => s.isRegistered && s.isSubscriptionValid
          );
          if (activeRegistered) {
            onStoresChanged(activeRegistered as StorePublicInfo);
          } else {
            onStoresChanged();
          }
        }

        // Determine latest developer activity between server & this device
        const localTime = Date.parse(localSnap?.state?.lastUpdatedAt || '') || 0;
        const serverTime = Date.parse(serverState?.lastUpdatedAt || '') || 0;
        const latestState: DeveloperStateRecord =
          localSnap?.state && localTime > serverTime && localSnap.state.lastActivityText
            ? localSnap.state
            : serverState || {
                lastTab: 'pelanggan',
                lastActivityText: '',
                lastUpdatedAt: new Date().toISOString(),
              };

        if (options?.isInitialLoginSync) {
          setActiveTab(latestState.lastTab || 'pelanggan');
          if (localTime > serverTime && latestState.lastActivityText) {
            fetch('/api/dev/activity', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                lastTab: latestState.lastTab,
                lastActivityText: latestState.lastActivityText,
              }),
            }).catch(() => {});
          }
        }
        setLastActivity(latestState);

        // Persist all developer data automatically to this developer's own device
        await syncDeveloperDataToDevice({
          stores: serverStores,
          storeBackupRows: serverBackupRows,
          videos: serverVideos,
          banners: serverBanners,
          state: latestState,
        }).catch(() => {});
        setLastDeviceSyncedAt(new Date().toISOString());
      } catch (err: any) {
        // Network error / Firestore fallback -> read from Firestore or Developer's own device DB
        const fsStores =
          isFirebaseConfigured &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
            ? await listStoresFromFirestore().catch(() => [])
            : [];
        const localSnap = await loadDeveloperDeviceSnapshot().catch(() => null);
        if (fsStores.length > 0) {
          setStores(fsStores);
          if (localSnap?.state) {
            setLastActivity(localSnap.state);
          }
        } else if (localSnap && (localSnap.stores.length > 0 || localSnap.state.lastActivityText)) {
          setStores(localSnap.stores);
          setLastActivity(localSnap.state);
          setLastDeviceSyncedAt(localSnap.lastSyncedAt || '');
          if (options?.isInitialLoginSync && localSnap.state.lastTab) {
            setActiveTab(localSnap.state.lastTab);
          }
        } else {
          setNotice({
            type: 'err',
            text: err?.message ? trRef.current(err.message) : copyRef.current.errLoadDev,
          });
        }
      } finally {
        setLoadingStores(false);
      }
    },
    []
  );

  const loadStores = useCallback(
    async (token: string) => {
      await syncDevPortal(token, { isInitialLoginSync: false });
    },
    [syncDevPortal]
  );

  const recordActivity = useCallback(
    async (tab: DevTab, activityText: string) => {
      const localState = await recordLocalDeveloperActivity(tab, activityText).catch(() => ({
        lastTab: tab,
        lastActivityText: activityText,
        lastUpdatedAt: new Date().toISOString(),
      }));
      setLastActivity(localState);

      if (devToken && devToken !== 'offline-dev') {
        safeFetchJson<{ state?: DeveloperStateRecord }>('/api/dev/activity', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({ lastTab: tab, lastActivityText: activityText }),
        })
          .then((res) => {
            if (res.ok && res.data?.state) setLastActivity(res.data.state);
          })
          .catch(() => {});
      }
    },
    [devToken]
  );

  const handleSelectTab = (tab: DevTab) => {
    setActiveTab(tab);
    setRenewTarget(null);
    recordActivity(tab, copy.actOpenedMenu(copy.tabs[tab]));
  };

  useEffect(() => {
    if (devToken) {
      syncDevPortal(devToken, { isInitialLoginSync: true });
    }
    return () => {
      revokeDevMediaUrls();
    };
  }, [devToken, syncDevPortal]);

  useEffect(() => {
    if (!devToken || !isFirebaseConfigured) return;

    const unsubStores = subscribeStoresInFirestore((fsStores) => {
      setStores(fsStores);
      void loadDeveloperDeviceSnapshot()
        .then((localSnap) =>
          syncDeveloperDataToDevice({
            stores: fsStores,
            storeBackupRows: (localSnap?.storeBackupRows || []).filter((r) =>
              fsStores.some((fs) => fs.id === Number(r.id))
            ),
            videos: localSnap?.videos || [],
            banners: localSnap?.banners || [],
            state: localSnap?.state,
          })
        )
        .catch(() => {});
    });

    void fetchPricingConfigFromFirestore()
      .then((cfg) => {
        if (cfg) {
          setPricingConfig(cfg);
          saveCachedPricingConfig(cfg);
        }
      })
      .catch(() => {});
    void listSalesAccountsFromFirestore()
      .then(setSalesAccounts)
      .catch(() => {});
    void listStoreRequestsFromFirestore()
      .then(setStoreRequests)
      .catch(() => {});

    const unsubPricing = subscribePricingConfigInFirestore((cfg) => {
      setPricingConfig(cfg);
      saveCachedPricingConfig(cfg);
    });
    const unsubSales = subscribeSalesAccountsInFirestore(setSalesAccounts);
    const unsubRequests = subscribeAllStoreRequestsInFirestore(setStoreRequests);

    return () => {
      unsubStores();
      unsubPricing();
      unsubSales();
      unsubRequests();
    };
  }, [devToken]);

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanPass = devPasswordInput.trim();
    if (!cleanPass) {
      setAuthError(copy.errEnterDevPass);
      return;
    }
    setAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const result = await authenticateDeveloperAccount(cleanPass, isOnlineNow, '/api/dev/login');
      setDevToken(result.token);
      setDevPasswordInput('');
    } catch (err: unknown) {
      const friendly = toFriendlyAuthError(err, copy.errLoginFailed);
      setAuthError(tr(friendly));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleExportDevBackup = async () => {
    setBackupBusy(true);
    setNotice(null);
    try {
      const json = await exportDeveloperBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `backup-pengembang-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice({
        type: 'ok',
        text: copy.okBackupExported,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errBackupExport });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportDevBackup = async (file?: File) => {
    if (!file) return;
    setBackupBusy(true);
    setNotice(null);
    try {
      const text = await file.text();
      const imported = await importDeveloperBackupJson(text);
      if (devToken && devToken !== 'offline-dev') {
        await fetch('/api/dev/restore-snapshot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({
            storeBackupRows: imported.backupRows,
            state: imported.state,
          }),
        });
        const localBlobs = await getDevMediaBlobsForRestore();
        for (const vid of localBlobs.videos) {
          await fetch(`/api/dev/ads/upload/${vid.slotNumber}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${devToken}`,
              'Content-Type': vid.mimeType || 'video/mp4',
              'X-Duration-Seconds': String(vid.durationSeconds || 10),
              'X-Package-Months': String(vid.packageMonths || 3),
              'X-Brand-Name': encodeURIComponent(vid.brandName || ''),
              ...(vid.expiresAt ? { 'X-Expires-At': vid.expiresAt } : {}),
            },
            body: vid.blob,
          }).catch(() => {});
        }
        for (const ban of localBlobs.banners) {
          await fetch(`/api/dev/ads/banners/upload/${ban.slotNumber}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${devToken}`,
              'Content-Type': ban.mimeType || 'image/jpeg',
              'X-Package-Months': String(ban.packageMonths || 3),
              'X-Brand-Name': encodeURIComponent(ban.brandName || ''),
              ...(ban.expiresAt ? { 'X-Expires-At': ban.expiresAt } : {}),
            },
            body: ban.blob,
          }).catch(() => {});
        }
      }
      if (devToken) {
        await syncDevPortal(devToken, { isInitialLoginSync: true });
      }
      onStoresChanged();
      onAdsChanged?.();
      setNotice({
        type: 'ok',
        text: copy.okBackupRestored(imported.storesCount, imported.mediaCount),
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errBackupRestore });
    } finally {
      setBackupBusy(false);
    }
  };

  // --- REGISTER STORE HANDLERS (UNIFIED FORM) ---
  const handleOpenRegister = () => {
    setShowRegisterForm(true);
    setNotice(null);
  };

  const handleUnifiedDeveloperRegister = async (payload: UnifiedStoreRegistrationPayload) => {
    if (!devToken) return;
    setRegSubmitting(true);
    setNotice(null);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      let enrichedStore: StoreAdminRecord | null = null;

      if (isFirebaseConfigured) {
        if (!isOnlineNow) {
          throw new Error('Pendaftaran toko membutuhkan koneksi internet untuk menyimpan ke Cloud Firestore.');
        }
        enrichedStore = await registerStoreInFirestore({
          name: payload.storeName,
          userId: payload.staffUserId,
          staffPassword: payload.staffPassword,
          ownerUserId: payload.ownerUserId,
          ownerPassword: payload.ownerPassword,
          subscriptionPlan: payload.subscriptionPlan,
          subscriptionPrice: payload.subscriptionPrice,
          adMode: payload.adMode,
          adPlan: payload.adPlan,
          adPrice: payload.adPrice,
          discountType: payload.discountType,
          discountValue: payload.discountValue,
          finalTotalPrice: payload.finalTotalPrice,
          paymentNote: payload.paymentNote,
          extraUsedStoreIds: stores.map((s) => s.id),
        });
      }

      if (devToken !== 'offline-dev' && isOnlineNow) {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          '/api/dev/stores/register',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({
              name: payload.storeName,
              userId: payload.staffUserId,
              staffPassword: payload.staffPassword,
              ownerUserId: payload.ownerUserId,
              ownerPassword: payload.ownerPassword,
              planId: payload.subscriptionPlan,
              subscriptionPriceOverride: payload.subscriptionPrice,
              adMode: payload.adMode,
              adPlan: payload.adPlan,
              adPriceOverride: payload.adPrice,
            }),
          }
        );
        if (!enrichedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errRegStore);
          }
          enrichedStore = {
            ...apiRes.data.store,
            discountType: payload.discountType,
            discountValue: payload.discountValue,
            finalTotalPrice: payload.finalTotalPrice,
            paymentNote: payload.paymentNote,
          };
        }
      }

      if (!enrichedStore) {
        throw new Error(copy.errRegStore);
      }

      setStores((prev) => [
        ...prev.filter((s) => s.id !== enrichedStore!.id),
        enrichedStore!,
      ].sort((a, b) => a.id - b.id));
      setShowRegisterForm(false);
      setNotice({
        type: 'ok',
        text: copy.okStoreRegistered(enrichedStore.name, formatRupiah(payload.finalTotalPrice)),
      });
      await recordActivity(
        'pelanggan',
        copy.actRegisteredStore(enrichedStore.name, enrichedStore.userId)
      );
      await loadStores(devToken);
      onStoresChanged(enrichedStore as StorePublicInfo);
      if (payload.adMode === 'developer' || payload.adMode === 'store') {
        onAdsChanged?.();
      }
    } catch (err: unknown) {
      const msg = formatFriendlyDevError(err, copy.errRegStore, copy.errFirestorePermission, tr);
      setNotice({ type: 'err', text: msg });
      throw err instanceof Error ? err : new Error(msg);
    } finally {
      setRegSubmitting(false);
    }
  };

  // --- PRICING CONFIG MODAL HANDLERS ---
  const openPricingModal = () => {
    setPricingDraft(ensureCompletePricingConfig(pricingConfig));
    setPricingError('');
    setShowPricingModal(true);
  };

  const updatePackageDraft = (
    category: 'storePlanPackages' | 'adPlanPackages',
    planId: SubscriptionPlanId,
    patch: Partial<PlanPackageConfig>
  ) => {
    setPricingDraft((prev) => {
      const completed = ensureCompletePricingConfig(prev);
      const currentGroup = completed[category]!;
      const nextPkg: PlanPackageConfig = {
        ...currentGroup[planId],
        ...patch,
      };
      if (nextPkg.discountType === 'percent') {
        nextPkg.discountValue = Math.min(100, Math.max(0, Math.round(Number(nextPkg.discountValue) || 0)));
      } else {
        nextPkg.discountValue = Math.min(
          1_000_000_000,
          Math.max(0, Math.round(Number(nextPkg.discountValue) || 0))
        );
      }
      nextPkg.price = Math.min(1_000_000_000, Math.max(0, Math.round(Number(nextPkg.price) || 0)));
      const nextGroup = {
        ...currentGroup,
        [planId]: nextPkg,
      };
      return {
        ...completed,
        [category]: nextGroup,
        storePlans:
          category === 'storePlanPackages'
            ? {
                '3_months': nextGroup['3_months'].price,
                '6_months': nextGroup['6_months'].price,
                '12_months': nextGroup['12_months'].price,
              }
            : completed.storePlans,
        adPlans:
          category === 'adPlanPackages'
            ? {
                '3_months': nextGroup['3_months'].price,
                '6_months': nextGroup['6_months'].price,
                '12_months': nextGroup['12_months'].price,
              }
            : completed.adPlans,
      };
    });
  };

  const handleSavePricingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setPricingError('');
    const completed = ensureCompletePricingConfig(pricingDraft);
    const hasEmptyName = SUBSCRIPTION_PLAN_IDS.some(
      (pid) =>
        !String(pricingDraft.storePlanPackages?.[pid]?.name ?? completed.storePlanPackages![pid].name).trim() ||
        !String(pricingDraft.adPlanPackages?.[pid]?.name ?? completed.adPlanPackages![pid].name).trim()
    );
    if (hasEmptyName) {
      setPricingError(copy.pricingErrEmptyName);
      return;
    }
    setPricingSaving(true);
    try {
      const normalizedDraft = ensureCompletePricingConfig({
        ...pricingDraft,
        storeDiscountType: 'none',
        storeDiscountValue: 0,
        adDiscountType: 'none',
        adDiscountValue: 0,
      });
      const saved = isFirebaseConfigured
        ? await upsertPricingConfigInFirestore(normalizedDraft)
        : { ...normalizedDraft, updatedAt: new Date().toISOString() };
      setPricingConfig(saved);
      saveCachedPricingConfig(saved);
      setShowPricingModal(false);
      setNotice({
        type: 'ok',
        text: copy.okPricingSaved,
      });
      await recordActivity(activeTab, copy.actPricingUpdated);
    } catch (err: unknown) {
      setPricingError(err instanceof Error ? tr(err.message) : copy.errPricingSave);
    } finally {
      setPricingSaving(false);
    }
  };

  // --- SALES ACCOUNT HANDLERS ---
  const handleCreateSalesAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSales(true);
    setNotice(null);
    try {
      const created = await createSalesAccountInFirestore({
        userId: newSalesUserId,
        password: newSalesPassword,
        name: newSalesName,
        region: newSalesRegion,
      });
      setSalesAccounts((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
      setNewSalesUserId('');
      setNewSalesPassword('');
      setNewSalesName('');
      setNewSalesRegion('');
      setShowCreateSalesForm(false);
      setNotice({
        type: 'ok',
        text: copy.okSalesCreated(created.name, created.userId, created.region),
      });
      await recordActivity('sales', copy.actSalesCreated(created.name, created.userId));
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, copy.errSalesCreate, copy.errFirestorePermission, tr),
      });
    } finally {
      setCreatingSales(false);
    }
  };

  const handleToggleSalesActive = async (sales: SalesAccountRecord) => {
    setSalesActionBusyId(sales.id);
    setNotice(null);
    try {
      const nextActive = !sales.isActive;
      await updateSalesAccountStatusInFirestore(sales.id, nextActive);
      setSalesAccounts((prev) =>
        prev.map((item) =>
          item.id === sales.id
            ? { ...item, isActive: nextActive, updatedAt: new Date().toISOString() }
            : item
        )
      );
      setNotice({
        type: 'ok',
        text: nextActive ? copy.okSalesEnabled(sales.name) : copy.okSalesDisabled(sales.name),
      });
      await recordActivity('sales', copy.actSalesToggled(nextActive, sales.name));
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, copy.errSalesStatus, copy.errFirestorePermission, tr),
      });
    } finally {
      setSalesActionBusyId(null);
    }
  };

  const handleSaveSalesPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetSalesTarget) return;
    setResettingSalesPass(true);
    setNotice(null);
    try {
      await updateSalesAccountPasswordInFirestore(
        resetSalesTarget.id,
        resetSalesTarget.userId,
        resetSalesPassword
      );
      setNotice({
        type: 'ok',
        text: copy.okSalesPassUpdated(resetSalesTarget.name, resetSalesTarget.userId),
      });
      await recordActivity('sales', copy.actSalesPassUpdated(resetSalesTarget.name));
      setResetSalesTarget(null);
      setResetSalesPassword('');
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, copy.errSalesPassSave, copy.errFirestorePermission, tr),
      });
    } finally {
      setResettingSalesPass(false);
    }
  };

  // --- STORE REQUEST APPROVAL (ACCEPT / TOLAK) HANDLERS ---
  const openApproveModal = (req: StoreRegistrationRequestRecord) => {
    setApproveModalTarget(req);
    setApproveSubPlan(req.subscriptionPlan);
    setApproveAdMode(req.adMode);
    setApproveAdPlan(req.adPlan || '3_months');
    setApproveDiscountType(req.discountType);
    setApproveDiscountVal(String(req.discountValue || 0));
    setApprovePaymentNote(req.paymentNote || '');
  };

  const handleConfirmApproveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModalTarget || !devToken) return;
    const req = approveModalTarget;
    setApprovingReqId(req.id);
    setNotice(null);

    try {
      const subOptions = buildSubscriptionPlanOptions(pricingConfig);
      const adOptions = buildAdPlanOptions(pricingConfig);
      const chosenSub = subOptions.find((p) => p.id === approveSubPlan) || subOptions[0];
      const chosenAd =
        approveAdMode === 'store'
          ? adOptions.find((p) => p.id === approveAdPlan) || adOptions[0]
          : null;
      const subtotal = chosenSub.price + (chosenAd ? chosenAd.price : 0);
      const discValNum = Math.max(0, Math.round(Number(approveDiscountVal) || 0));
      const clampedDiscVal =
        approveDiscountType === 'percent' ? Math.min(100, discValNum) : discValNum;
      const finalTotal = applyDiscountToAmount(subtotal, approveDiscountType, clampedDiscVal);

      const approved = await approveStoreRequestInFirestore(req, {
        extraUsedStoreIds: stores.map((s) => s.id),
        subscriptionPlan: chosenSub.id,
        subscriptionBasePrice: chosenSub.basePrice,
        subscriptionPrice: chosenSub.price,
        adMode: approveAdMode,
        adPlan: approveAdMode === 'store' ? chosenAd?.id || '3_months' : null,
        adBasePrice: chosenAd ? chosenAd.basePrice : 0,
        adPrice: chosenAd ? chosenAd.price : 0,
        discountType: approveDiscountType,
        discountValue: approveDiscountType === 'none' ? 0 : clampedDiscVal,
        finalTotalPrice: finalTotal,
        paymentNote: approvePaymentNote.trim(),
        reviewedBy: copy.reviewedByLabel,
      });

      setApproveModalTarget(null);
      setNotice({
        type: 'ok',
        text: copy.okReqApproved(req.storeName, req.createdBySalesName, approved.approvedStoreId),
      });
      await recordActivity(
        'antrean',
        copy.actReqApproved(req.storeName, req.createdBySalesName, approved.approvedStoreId)
      );
      await loadStores(devToken);
      onStoresChanged(approved.store as StorePublicInfo);
      onAdsChanged?.();
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? tr(err.message) : copy.errReqApprove,
      });
    } finally {
      setApprovingReqId(null);
    }
  };

  const handleConfirmRejectRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalTarget) return;
    setRejectingReq(true);
    setNotice(null);
    try {
      await rejectStoreRequestInFirestore(
        rejectModalTarget.id,
        rejectReasonInput.trim() || copy.defaultRejectReason,
        copy.reviewedByLabel
      );
      setNotice({
        type: 'ok',
        text: copy.okReqRejected(rejectModalTarget.storeName),
      });
      await recordActivity(
        'antrean',
        copy.actReqRejected(rejectModalTarget.storeName, rejectModalTarget.createdBySalesName)
      );
      setRejectModalTarget(null);
      setRejectReasonInput('');
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? tr(err.message) : copy.errReqReject,
      });
    } finally {
      setRejectingReq(false);
    }
  };

  const handleAssignAdPlan = async (
    targetStore: StoreAdminRecord,
    mode: 'store' | 'developer',
    planId?: SubscriptionPlanId,
    origin: 'register' | 'renew' | 'modal' = 'register',
    stayOnCurrentTab = false
  ) => {
    if (!devToken) return;
    setAdSaving(true);
    setNotice(null);
    try {
      const matchedAdOption =
        mode === 'store'
          ? buildAdPlanOptions(pricingConfig).find((p) => p.id === (planId || '3_months'))
          : null;
      const customAdPrice = matchedAdOption ? matchedAdOption.price : 0;

      let updatedStore: StoreAdminRecord | null = null;
      if (isFirebaseConfigured) {
        updatedStore = await assignStoreAdPlanInFirestore(
          targetStore.id,
          mode,
          mode === 'store' ? planId || '3_months' : null,
          customAdPrice
        );
      }

      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          `/api/dev/stores/${targetStore.id}/ad-plan`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({ mode, planId }),
          }
        );
        if (!updatedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errAdActivate);
          }
          updatedStore = apiRes.data.store;
        }
      }

      const resolvedStore = updatedStore || targetStore;

      if (origin === 'register') {
        setShowRegisterForm(false);
      } else if (origin === 'renew') {
        setRenewTarget(null);
      } else {
        setAdConfigTarget(null);
      }

      if (mode === 'store') {
        const matchedPlan = buildAdPlanOptions(pricingConfig).find((p) => p.id === planId);
        const fallbackPlan =
          matchedPlan?.label ||
          AD_SUBSCRIPTION_PLANS.find((p) => p.id === planId)?.label ||
          copy.cardActiveStatus;
        const planLabel = matchedPlan?.hasCustomName
          ? matchedPlan.label
          : planId
            ? getPlanLabel(planId, fallbackPlan)
            : copy.cardActiveStatus;
        setNotice({
          type: 'ok',
          text: copy.okAdStoreActive(planLabel, resolvedStore.name),
        });
        await recordActivity(
          stayOnCurrentTab ? activeTab : 'iklan',
          copy.actAdStoreActive(planLabel, resolvedStore.name)
        );
      } else {
        setNotice({
          type: 'ok',
          text: stayOnCurrentTab
            ? copy.okAdDevActiveStay(resolvedStore.name)
            : copy.okAdDevActiveGo(resolvedStore.name),
        });
        if (!stayOnCurrentTab) {
          setActiveTab('iklan');
        }
        await recordActivity(
          stayOnCurrentTab ? activeTab : 'iklan',
          copy.actAdDevActive(resolvedStore.name)
        );
      }

      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errAdConfig });
    } finally {
      setAdSaving(false);
    }
  };

  // --- RENEW STOPPED STORE HANDLERS ---
  const handleStartRenewStore = (store: StoreAdminRecord) => {
    setRenewTarget(store);
    setRenewName(store.name);
    setRenewUserId(store.userId);
    setRenewPassword('');
    setRenewOwnerUserId(store.ownerUserId || '');
    setRenewOwnerPassword('');
    setRenewStep('form');
    setNotice(null);
  };

  const handleProceedToRenewPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewName.trim() || !renewUserId.trim()) {
      setNotice({ type: 'err', text: copy.errRenewRequired });
      return;
    }
    if (renewPassword.trim() && renewPassword.trim().length < 4) {
      setNotice({ type: 'err', text: copy.errRenewStaffPassMin });
      return;
    }
    if (renewOwnerPassword.trim() && renewOwnerPassword.trim().length < 4) {
      setNotice({ type: 'err', text: copy.errRenewOwnerPassMin });
      return;
    }
    if (
      renewOwnerUserId.trim() &&
      renewUserId.trim().toLowerCase() === renewOwnerUserId.trim().toLowerCase()
    ) {
      setNotice({
        type: 'err',
        text: copy.errRenewSameUid,
      });
      return;
    }
    setNotice(null);
    setRenewStep('plan');
  };

  const handleConfirmRenewPlan = async (planId: SubscriptionPlanId) => {
    if (!devToken || !renewTarget) return;
    setRenewSubmitting(true);
    setNotice(null);
    try {
      const subOption = buildSubscriptionPlanOptions(pricingConfig).find((p) => p.id === planId);
      const subPrice = subOption ? subOption.price : 0;
      let renewedStore: StoreAdminRecord | null = null;

      if (isFirebaseConfigured) {
        await updateStoreAdminInFirestore(renewTarget.id, {
          name: renewName.trim(),
          userId: renewUserId.trim(),
          ownerUserId: renewOwnerUserId.trim() || renewTarget.ownerUserId || `owner_${renewUserId.trim()}`,
          staffPassword: renewPassword.trim() || undefined,
          ownerPassword: renewOwnerPassword.trim() || undefined,
        });
        renewedStore = await renewStoreInFirestore(renewTarget.id, planId, subPrice);
      }

      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          `/api/dev/stores/${renewTarget.id}/renew`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({
              name: renewName.trim(),
              userId: renewUserId.trim(),
              newStaffPassword: renewPassword.trim() || undefined,
              ownerUserId: renewOwnerUserId.trim(),
              newOwnerPassword: renewOwnerPassword.trim() || undefined,
              planId,
            }),
          }
        );
        if (!renewedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errRenewFailed);
          }
          renewedStore = apiRes.data.store;
        }
      }

      if (!renewedStore) throw new Error(copy.errRenewFailed);
      setRenewTarget(renewedStore);
      setRenewStep('ads_prompt');
      setNotice({
        type: 'ok',
        text: copy.okRenewed(renewedStore.name),
      });
      await recordActivity('berhenti', copy.actRenewed(renewedStore.name));
      await loadStores(devToken);
      onStoresChanged(renewedStore as StorePublicInfo);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errRenewShort });
    } finally {
      setRenewSubmitting(false);
    }
  };

  // --- EDIT / TOGGLE / EXPIRE STORE HANDLERS ---
  const openEditModal = (store: StoreAdminRecord) => {
    setEditTarget(store);
    setEditName(store.name);
    setEditUserId(store.userId);
    setEditNewPassword('');
    setEditOwnerUserId(store.ownerUserId || '');
    setEditNewOwnerPassword('');
  };

  const handleSaveEditStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devToken || !editTarget) return;
    setEditSaving(true);
    setNotice(null);
    try {
      let editedStore: StoreAdminRecord | null = null;
      if (isFirebaseConfigured) {
        editedStore = await updateStoreAdminInFirestore(editTarget.id, {
          name: editName.trim(),
          userId: editUserId.trim(),
          ownerUserId: editOwnerUserId.trim() || editTarget.ownerUserId || `owner_${editUserId.trim()}`,
          staffPassword: editNewPassword.trim() || undefined,
          ownerPassword: editNewOwnerPassword.trim() || undefined,
        });
      }

      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          `/api/dev/stores/${editTarget.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({
              name: editName.trim(),
              userId: editUserId.trim(),
              newStaffPassword: editNewPassword.trim() || undefined,
              ownerUserId: editOwnerUserId.trim(),
              newOwnerPassword: editNewOwnerPassword.trim() || undefined,
            }),
          }
        );
        if (!editedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errEditStore);
          }
          editedStore = apiRes.data.store;
        }
      }

      if (!editedStore) throw new Error(copy.errEditStore);
      setEditTarget(null);
      setNotice({ type: 'ok', text: copy.okEditStore(editedStore.name) });
      await recordActivity(activeTab, copy.actEditStore(editedStore.name));
      await loadStores(devToken);
      onStoresChanged(editedStore as StorePublicInfo);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errEditStoreData });
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleActive = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      const nextActive = !store.isActive;
      let updatedStore: StoreAdminRecord | null = null;
      if (isFirebaseConfigured) {
        updatedStore = await toggleStoreActiveInFirestore(store.id, nextActive);
      }
      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          `/api/dev/stores/${store.id}/status`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({ isActive: nextActive }),
          }
        );
        if (!updatedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errToggleStore);
          }
          updatedStore = apiRes.data.store;
        }
      }
      const resolvedStore = updatedStore || { ...store, isActive: nextActive };
      setNotice({
        type: 'ok',
        text: resolvedStore.isActive
          ? copy.okStoreEnabled(resolvedStore.name)
          : copy.okStoreDisabled(resolvedStore.name),
      });
      await recordActivity(
        'pelanggan',
        resolvedStore.isActive
          ? copy.actStoreEnabled(resolvedStore.name)
          : copy.actStoreDisabled(resolvedStore.name)
      );
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errToggleStore });
    }
  };

  const handleStopSubscription = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      let stoppedStore: StoreAdminRecord | null = null;
      if (isFirebaseConfigured) {
        stoppedStore = await stopStoreSubscriptionInFirestore(store.id);
      }
      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord; error?: string }>(
          `/api/dev/stores/${store.id}/expire`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${devToken}` },
          }
        );
        if (!stoppedStore) {
          if (!apiRes.backendAvailable || !apiRes.ok || !apiRes.data?.store) {
            throw new Error(apiRes.error || copy.errStopSub);
          }
          stoppedStore = apiRes.data.store;
        }
      }
      const resolvedStore = stoppedStore || store;
      setNotice({
        type: 'ok',
        text: copy.okSubStopped(resolvedStore.name),
      });
      await recordActivity('berlangganan', copy.actSubStopped(resolvedStore.name));
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errStopSubShort });
    }
  };

  // --- PERMANENT DELETE ---
  const handleConfirmDeleteStore = async () => {
    if (!devToken || !deleteTarget) return;
    setDeleting(true);
    const deletedStoreId = deleteTarget.id;
    const deletedStoreName = deleteTarget.name;
    try {
      if (isFirebaseConfigured) {
        await deleteStoreWithSubcollectionsFromFirestore(deletedStoreId);
      }
      if (devToken !== 'offline-dev') {
        const apiRes = await safeFetchJson<{ error?: string }>(`/api/dev/stores/${deletedStoreId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${devToken}` },
        });
        if (!isFirebaseConfigured && (!apiRes.backendAvailable || !apiRes.ok)) {
          throw new Error(apiRes.error || copy.errDeleteStore);
        }
      }

      const localSnap = await loadDeveloperDeviceSnapshot().catch(() => null);
      if (localSnap) {
        await syncDeveloperDataToDevice({
          stores: localSnap.stores.filter((s) => s.id !== deletedStoreId),
          storeBackupRows: localSnap.storeBackupRows.filter((r) => Number(r.id) !== deletedStoreId),
          videos: localSnap.videos,
          banners: localSnap.banners,
          state: localSnap.state,
        }).catch(() => {});
      }

      setStores((prev) => prev.filter((s) => s.id !== deletedStoreId));
      setNotice({
        type: 'ok',
        text: copy.okStoreDeleted(deletedStoreName),
      });
      await recordActivity('hapus', copy.actStoreDeleted(deletedStoreName));
      setDeleteTarget(null);
      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message ? tr(err.message) : copy.errDeletePermanent });
    } finally {
      setDeleting(false);
    }
  };

  // Helper renderer for "Iklan Berbayar" 2-option & 3-package choice inside Register/Renew/Modal
  const renderPaidAdsStep = (
    targetStore: StoreAdminRecord,
    step: 'ads_prompt' | 'ads_store_plan',
    setStep: (s: PostPlanStep) => void,
    origin: 'register' | 'renew',
    onSkip: () => void
  ) => (
    <div className="space-y-4">
      {step === 'ads_prompt' ? (
        <>
          <div className="rounded-3xl bg-[#E0F2FE]/70 border border-sky-200 p-4">
            <h4 className="font-display font-extrabold text-[#1E293B] text-base flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#0284C7]" />
              {copy.paidAdsMenuFor(targetStore.name)}
            </h4>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              {copy.paidAdsMenuDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={adSaving}
              onClick={() => setStep('ads_store_plan')}
              className="text-left p-5 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white/95 hover:bg-[#F0F9FF] transition-all cursor-pointer space-y-2 shadow-[0_8px_22px_rgba(148,163,184,0.14)] btn-pastel-spring"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-lg text-[#0284C7]">
                  {copy.storeAdTitle}
                </span>
                <Store className="w-5 h-5 text-[#0284C7]" />
              </div>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                {copy.storeAdDesc}
              </p>
              <span className="inline-block text-xs font-bold text-[#0284C7] pt-1">
                {copy.storeAdBtn}
              </span>
            </button>

            <button
              type="button"
              disabled={adSaving}
              onClick={() => handleAssignAdPlan(targetStore, 'developer', undefined, origin)}
              className="text-left p-5 rounded-3xl border border-emerald-200 hover:border-emerald-300 bg-white/95 hover:bg-[#ECFDF5] transition-all cursor-pointer space-y-2 disabled:opacity-60 shadow-[0_8px_22px_rgba(148,163,184,0.14)] btn-pastel-spring"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-lg text-[#1E293B]">
                  {copy.devAdTitle}
                </span>
                <Film className="w-5 h-5 text-emerald-700" />
              </div>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                {copy.devAdDesc}
              </p>
              <span className="inline-block text-xs font-bold text-emerald-700 pt-1">
                {copy.devAdBtn}
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#475569]">{copy.skipAdNote}</p>
            <button
              type="button"
              disabled={adSaving}
              onClick={onSkip}
              className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-xs font-bold cursor-pointer disabled:opacity-60 btn-pastel-spring"
            >
              {adSaving ? copy.activatingBtn : copy.skipAdBtn}
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {buildAdPlanOptions(pricingConfig).map((plan) => {
              const hasPromo = plan.discountEnabled && plan.price < plan.basePrice;
              return (
                <button
                  key={plan.id}
                  type="button"
                  disabled={adSaving}
                  onClick={() => handleAssignAdPlan(targetStore, 'store', plan.id, origin)}
                  className="text-left p-5 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] transition-all cursor-pointer flex flex-col justify-between min-h-[144px] disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="font-display font-extrabold text-[#1E293B] text-base leading-snug">
                      {plan.hasCustomName ? plan.label : getPlanLabel(plan.id, plan.label)}
                    </span>
                    <CreditCard className="w-5 h-5 text-[#0284C7] shrink-0" />
                  </div>
                  <div>
                    {hasPromo && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-mono text-slate-400 line-through">
                          {formatRupiah(plan.basePrice)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                          {plan.discountType === 'percent'
                            ? `-${plan.discountValue}%`
                            : `-${formatRupiah(plan.discountAmount)}`}
                        </span>
                      </div>
                    )}
                    <p className="font-mono text-2xl font-extrabold text-[#0284C7] tabular-nums">
                      {plan.priceLabel}
                    </p>
                    <p className="text-xs text-[#475569] mt-1">
                      {copy.storeAdPlanSub(getAdDurationLabel(plan.months))}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setStep('ads_prompt')}
            className="text-sm font-bold text-[#0284C7] hover:underline cursor-pointer"
          >
            {copy.backToAdChoice}
          </button>
        </div>
      )}
    </div>
  );

  // --- PASSWORD GATE SCREEN ---
  if (!devToken) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-20 sm:pb-24">
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[48px] px-5 py-2.5 rounded-full bg-white/95 border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(148,163,184,0.18)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            {copy.backToHome}
          </button>
        </div>

        <section className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_46px_rgba(148,163,184,0.22)] animate-pastel-pop">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 flex items-center justify-center mb-5 shadow-sm mascot-nod">
            <ShieldCheck className="w-7 h-7 text-[#0369A1]" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#1E293B] mb-1.5">
            {copy.gateTitle}
          </h1>
          <p className="text-sm text-[#475569] mb-6 leading-relaxed">
            {copy.gateSubtitle}
          </p>

          {authError && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {authError}
            </div>
          )}

          <form onSubmit={handleDevLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-[#1E293B] mb-1.5">
                {copy.gatePassLabel}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder={copy.gatePassPlaceholder}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-[#1E293B] font-mono bg-[#F8FAFC] outline-none"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.34)] btn-pastel-spring"
            >
              {authLoading ? copy.verifying : copy.openDevPanelBtn}
            </button>
          </form>
        </section>
      </main>
    );
  }

  const dynamicStorePlans = buildSubscriptionPlanOptions(pricingConfig);
  const dynamicAdPlans = buildAdPlanOptions(pricingConfig);
  const activeSubscribers = stores.filter((s) => s.isSubscriptionValid);
  const stoppedSubscribers = stores.filter((s) => !s.isSubscriptionValid);
  const pendingRequests = storeRequests.filter((r) => r.status === 'pending');
  const approvedRequests = storeRequests.filter((r) => r.status === 'approved');
  const rejectedRequests = storeRequests.filter((r) => r.status === 'rejected');
  const visibleRequests =
    requestFilter === 'all'
      ? storeRequests
      : storeRequests.filter((r) => r.status === requestFilter);

  const matchingDeleteStores = stores.filter((s) => {
    if (!deleteSearch.trim()) return true;
    const q = deleteSearch.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.userId.toLowerCase().includes(q);
  });

  const devGroupCopy = DEV_GROUP_LABELS[language] || DEV_GROUP_LABELS.id;
  const activeDevGroup: DevMenuGroup =
    activeTab === 'pelanggan' || activeTab === 'antrean'
      ? 'stores'
      : activeTab === 'sales' || activeTab === 'berlangganan' || activeTab === 'berhenti'
        ? 'sales'
        : 'ads_data';

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 pt-5 sm:pt-7 pb-20 sm:pb-24 space-y-6 animate-pastel-fade">
      {/* Header Toolbar */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-6 space-y-3.5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="space-y-1">
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0284C7] shrink-0" />
              <span>{copy.panelTitle}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              {copy.panelSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPricingModal}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[#FCD34D] bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs btn-pastel-spring"
              title={copy.btnPricingTitle}
            >
              <BadgePercent className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>{copy.btnPricingLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSystemTools((prev) => !prev)}
              aria-expanded={showSystemTools}
              className={`min-h-[44px] px-4 py-2 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring ${
                showSystemTools
                  ? 'bg-[#E0F2FE] border-sky-300 text-[#0369A1]'
                  : 'bg-[#F0F9FF] border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
              }`}
            >
              <HardDrive className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>{devGroupCopy.systemTools}</span>
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <ArrowLeft className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>{copy.btnHomeLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDevToken(null);
                onLogoutDeveloper?.();
              }}
              className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{copy.btnLogoutDev}</span>
            </button>
          </div>
        </div>

        {/* Collapsible System & Backup Tools */}
        {showSystemTools && (
          <div className="pt-3.5 border-t border-sky-100 flex flex-wrap items-center justify-between gap-2.5 animate-pastel-fade">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openAppVersionModal}
                className="min-h-[40px] px-4 py-1.5 rounded-full border border-sky-200 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                title={copy.btnApkTitle}
              >
                <Smartphone className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>{copy.btnApkLabel}</span>
              </button>

              <button
                type="button"
                disabled={backupBusy}
                onClick={handleExportDevBackup}
                className="min-h-[40px] px-4 py-1.5 rounded-full border border-emerald-200 bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 btn-pastel-spring"
                title={copy.btnBackupTitle}
              >
                <Download className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{copy.btnBackupLabel}</span>
              </button>

              <label className="min-h-[40px] px-4 py-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring">
                <Upload className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>{copy.btnRestoreLabel}</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  disabled={backupBusy}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleImportDevBackup(f);
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Compact Developer Device Sync Status Strip */}
      <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] rounded-2xl border border-sky-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-wrap">
          <HardDrive className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs sm:text-sm text-[#1E293B] leading-snug break-words">
            <span className="font-bold text-[#0369A1]">{copy.lastActivityLabel}</span>{' '}
            {lastActivity?.lastActivityText
              ? tr(lastActivity.lastActivityText)
              : copy.actOpenedMenu(copy.tabs[activeTab])}
          </p>
          {devToken === 'offline-dev' && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold shrink-0">
              {copy.offlineBadge}
            </span>
          )}
        </div>
        <span className="text-[11px] text-[#475569] font-mono shrink-0">
          {formatDateTimeLocalized(lastActivity?.lastUpdatedAt || lastDeviceSyncedAt)}
        </span>
      </div>

      {/* Grouped Navigation Bar (3 Primary Groups + Clean Sub-Pills) */}
      <div className="bg-white/95 p-3.5 sm:p-4 rounded-3xl border border-sky-200 space-y-3 shadow-[0_12px_30px_rgba(148,163,184,0.14)]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (activeDevGroup !== 'stores') handleSelectTab('pelanggan');
            }}
            className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug transition-all btn-pastel-spring ${
              activeDevGroup === 'stores'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs'
                : 'bg-[#F0F9FF] text-[#475569] border border-sky-200 hover:text-[#1E293B] hover:bg-[#E0F2FE]'
            }`}
          >
            <Store className="w-4 h-4 shrink-0" />
            <span>{devGroupCopy.stores}</span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-full bg-white/85 text-[#0369A1] shrink-0">
              {stores.length}
            </span>
            {pendingRequests.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-[11px] font-extrabold shrink-0">
                +{pendingRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeDevGroup !== 'sales') handleSelectTab('sales');
            }}
            className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug transition-all btn-pastel-spring ${
              activeDevGroup === 'sales'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs'
                : 'bg-[#F0F9FF] text-[#475569] border border-sky-200 hover:text-[#1E293B] hover:bg-[#E0F2FE]'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>{devGroupCopy.sales}</span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-full bg-white/85 text-[#0369A1] shrink-0">
              {salesAccounts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeDevGroup !== 'ads_data') handleSelectTab('iklan');
            }}
            className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug transition-all btn-pastel-spring ${
              activeDevGroup === 'ads_data'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs'
                : 'bg-[#F0F9FF] text-[#475569] border border-sky-200 hover:text-[#1E293B] hover:bg-[#E0F2FE]'
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>{devGroupCopy.adsData}</span>
          </button>
        </div>

        {/* Sub-Pills inside Active Workspace Group */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-sky-100">
          {activeDevGroup === 'stores' && (
            <>
              <button
                type="button"
                onClick={() => handleSelectTab('pelanggan')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'pelanggan'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.pelanggan} ({stores.length})</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('antrean')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'antrean'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.antrean}</span>
                {pendingRequests.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#1E293B] text-[11px] font-extrabold tabular-nums">
                    {pendingRequests.length}
                  </span>
                )}
              </button>
            </>
          )}

          {activeDevGroup === 'sales' && (
            <>
              <button
                type="button"
                onClick={() => handleSelectTab('sales')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'sales'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.sales} ({salesAccounts.length})</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('berlangganan')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'berlangganan'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.berlangganan} ({activeSubscribers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('berhenti')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'berhenti'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.berhenti} ({stoppedSubscribers.length})</span>
              </button>
            </>
          )}

          {activeDevGroup === 'ads_data' && (
            <>
              <button
                type="button"
                onClick={() => handleSelectTab('iklan')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'iklan'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.iklan}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('hapus')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer leading-snug transition-all ${
                  activeTab === 'hapus'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <UserX className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabs.hapus}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-3xl border text-sm flex items-center justify-between gap-3 shadow-sm ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: MENU PELANGGAN & REGISTER TOKO */}
      {activeTab === 'pelanggan' && (
        <section className="space-y-5">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-[0_10px_28px_rgba(148,163,184,0.12)]">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                {copy.tabPelangganTitle}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                {copy.tabPelangganSub}
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenRegister}
              className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{copy.registerStoreBtn}</span>
            </button>
          </div>

          {showRegisterForm && (
            <StoreRegistrationForm
              mode="developer"
              pricingConfig={pricingConfig}
              submitting={regSubmitting}
              onCancel={() => setShowRegisterForm(false)}
              onSubmit={handleUnifiedDeveloperRegister}
            />
          )}

          {/* All Registered Stores Table (NO storeCode anywhere) */}
          <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#E0F2FE]/70 border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                    <th className="py-3 px-4">{copy.thStoreName}</th>
                    <th className="py-3 px-4">{copy.thStaffOwnerId}</th>
                    <th className="py-3 px-4 text-right">{copy.thProducts}</th>
                    <th className="py-3 px-4">{copy.thSubStatus}</th>
                    <th className="py-3 px-4">{copy.thAdStatus}</th>
                    <th className="py-3 px-4">{copy.thExpires}</th>
                    <th className="py-3 px-4 text-right">{copy.thSettings}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {loadingStores ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        {copy.loadingStores}
                      </td>
                    </tr>
                  ) : stores.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        {copy.noStoresYet}
                      </td>
                    </tr>
                  ) : (
                    stores.map((s) => (
                      <tr key={s.id} className="hover:bg-[#F0F9FF]/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#1E293B]">{s.name}</div>
                          {s.createdBySalesId && (
                            <div className="text-[11px] font-semibold text-[#0284C7] mt-0.5">
                              Sales: {s.createdBySalesName || s.createdBySalesId}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-mono text-[#1E293B]">
                            {copy.staffPrefix} {s.userId}
                          </div>
                          <div className="font-mono text-[#0284C7] mt-0.5">
                            {copy.ownerPrefix} {s.ownerUserId || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                          {s.productCount}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-bold ${
                              s.isSubscriptionValid ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {s.isSubscriptionValid
                              ? copy.statusSubActive
                              : !s.isActive
                                ? copy.statusDisabled
                                : copy.statusSubExpired}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-[#475569]">
                          {formatAdStatus(s)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#475569]">
                          {formatDateLocalized(s.subscriptionEndAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="min-h-[36px] px-3 py-1 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0284C7]" />
                              {copy.btnEdit}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(s)}
                              className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer btn-pastel-spring ${
                                s.isActive
                                  ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900'
                                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {s.isActive ? (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5" />
                                  {copy.btnDisable}
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  {copy.btnEnable}
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: ANTREAN PENGAJUAN TOKO DARI SALES (ACCEPT / TOLAK) */}
      {activeTab === 'antrean' && (
        <section className="space-y-5">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-[0_10px_28px_rgba(148,163,184,0.12)]">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                {copy.tabAntreanTitle}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">{copy.tabAntreanSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 bg-white/95 p-1.5 rounded-2xl sm:rounded-full border border-sky-200 shadow-xs max-w-full">
              {(
                [
                  { id: 'pending', label: copy.filterPending(pendingRequests.length) },
                  { id: 'approved', label: copy.filterApproved(approvedRequests.length) },
                  { id: 'rejected', label: copy.filterRejected(rejectedRequests.length) },
                  { id: 'all', label: copy.filterAll(storeRequests.length) },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRequestFilter(tab.id)}
                  className={`min-h-[36px] px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer transition-all btn-pastel-spring ${
                    requestFilter === tab.id
                      ? 'bg-[#FEF3C7] text-[#1E293B] border border-[#FCD34D] shadow-xs'
                      : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleRequests.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center text-sm text-[#475569] shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              {requestFilter === 'pending' ? copy.emptyPendingReqs : copy.emptyFilterReqs}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleRequests.map((req) => {
                const subMatch = dynamicStorePlans.find((p) => p.id === req.subscriptionPlan);
                const subPlanFallback = subMatch?.label || req.subscriptionPlan;
                const subPlanLabel = subMatch?.hasCustomName
                  ? subMatch.label
                  : getPlanLabel(req.subscriptionPlan, subPlanFallback);
                const adMatch = req.adPlan
                  ? dynamicAdPlans.find((p) => p.id === req.adPlan)
                  : undefined;
                const adPlanFallback = req.adPlan ? adMatch?.label || req.adPlan : '';
                const adPlanLabel = req.adPlan
                  ? adMatch?.hasCustomName
                    ? adMatch.label
                    : getPlanLabel(req.adPlan, adPlanFallback)
                  : '';

                return (
                  <article
                    key={req.id}
                    className="bg-white/95 rounded-3xl border border-sky-200 p-5 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                              {req.storeName}
                            </h3>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                                req.status === 'pending'
                                  ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                  : req.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                                    : 'bg-rose-100 text-rose-900 border border-rose-200'
                              }`}
                            >
                              {req.status === 'pending'
                                ? copy.badgePending
                                : req.status === 'approved'
                                  ? copy.badgeApproved(req.approvedStoreId)
                                  : copy.badgeRejected}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-1">
                            {copy.submittedAt(formatDateTimeLocalized(req.createdAt))}
                          </p>
                        </div>
                      </div>

                      {/* Sales Identity */}
                      <div className="rounded-2xl bg-[#E0F2FE]/60 border border-sky-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-[#1E293B] inline-flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 text-[#0284C7]" />
                          Sales: {req.createdBySalesName} ({req.createdBySalesId})
                        </span>
                        {req.createdBySalesRegion && (
                          <span className="text-[#0369A1] font-semibold inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {req.createdBySalesRegion}
                          </span>
                        )}
                      </div>

                      {/* Credentials & Packages */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-3 space-y-1">
                          <p className="font-extrabold text-[#1E293B]">{copy.storeCredsTitle}</p>
                          <p className="text-[#475569]">
                            {copy.staffUidLabel}{' '}
                            <span className="font-mono font-bold text-[#1E293B]">
                              {req.staffUserId}
                            </span>
                          </p>
                          <p className="text-[#475569]">
                            {copy.ownerUidLabel}{' '}
                            <span className="font-mono font-bold text-[#0284C7]">
                              {req.ownerUserId}
                            </span>
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-3 space-y-1">
                          <p className="font-extrabold text-[#1E293B]">{copy.pkgCostTitle}</p>
                          <p className="text-[#475569]">
                            {copy.storePkgLabel}{' '}
                            <strong className="text-[#1E293B]">{subPlanLabel}</strong> (
                            {formatRupiah(req.subscriptionPrice)})
                          </p>
                          <p className="text-[#475569]">
                            {copy.adPkgLabel}{' '}
                            <strong className="text-[#0284C7]">
                              {req.adMode === 'store'
                                ? `${adPlanLabel} (${formatRupiah(req.adPrice)})`
                                : req.adMode === 'developer'
                                  ? copy.devAdTitle
                                  : copy.adNoneLabel}
                            </strong>
                          </p>
                          {req.discountType !== 'none' && req.discountValue > 0 && (
                            <p className="text-emerald-700 font-bold">
                              {copy.extraDiscountLabel}{' '}
                              {req.discountType === 'percent'
                                ? `${req.discountValue}%`
                                : formatRupiah(req.discountValue)}
                            </p>
                          )}
                          <p className="font-mono text-sm font-black text-[#0369A1] pt-0.5">
                            {copy.finalTotalLabel} {formatRupiah(req.finalTotalPrice)}
                          </p>
                        </div>
                      </div>

                      {(req.paymentNote || req.paymentProofUrl) && (
                        <div className="rounded-2xl bg-[#FEF9C3]/70 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-amber-950 space-y-0.5">
                            <p className="font-extrabold">{copy.paymentNoteTitle}</p>
                            <p>{req.paymentNote || '-'}</p>
                          </div>
                          {req.paymentProofUrl && (
                            <button
                              type="button"
                              onClick={() => setProofPreviewUrl(req.paymentProofUrl)}
                              className="shrink-0 rounded-xl overflow-hidden border border-amber-300 hover:border-[#38BDF8] cursor-pointer btn-pastel-spring"
                              title={copy.paymentProofTitle}
                            >
                              <img
                                src={req.paymentProofUrl}
                                alt={copy.paymentProofAlt}
                                className="w-20 h-16 object-contain bg-white"
                              />
                            </button>
                          )}
                        </div>
                      )}

                      {req.status === 'rejected' && req.rejectionReason && (
                        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                          <strong>{copy.rejectionReasonLabel}</strong> {req.rejectionReason}
                        </div>
                      )}
                    </div>

                    {req.status === 'pending' && (
                      <div className="pt-3 border-t border-sky-100 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectModalTarget(req);
                            setRejectReasonInput('');
                          }}
                          className="min-h-[42px] px-4 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                        >
                          <XCircle className="w-4 h-4" />
                          {copy.btnReject}
                        </button>
                        <button
                          type="button"
                          disabled={approvingReqId === req.id}
                          onClick={() => openApproveModal(req)}
                          className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border border-emerald-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 btn-pastel-spring"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          {approvingReqId === req.id ? copy.activatingBtn : copy.btnAcceptActivate}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: MANAJEMEN AKUN SALES */}
      {activeTab === 'sales' && (
        <section className="space-y-5">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-[0_10px_28px_rgba(148,163,184,0.12)]">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                {copy.tabSalesTitle}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">{copy.tabSalesSub}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateSalesForm((prev) => !prev)}
              className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{showCreateSalesForm ? copy.btnCloseSalesForm : copy.btnNewSalesAccount}</span>
            </button>
          </div>

          {showCreateSalesForm && (
            <form
              onSubmit={handleCreateSalesAccount}
              className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-pop"
            >
              <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                {copy.formCreateSalesTitle}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.salesUidInputLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesUserId}
                    onChange={(e) => setNewSalesUserId(e.target.value)}
                    placeholder={copy.salesUidPlaceholder}
                    autoCapitalize="none"
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.salesPassInputLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesPassword}
                    onChange={(e) => setNewSalesPassword(e.target.value)}
                    placeholder={copy.salesPassPlaceholder}
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.salesNameInputLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesName}
                    onChange={(e) => setNewSalesName(e.target.value)}
                    placeholder={copy.salesNamePlaceholder}
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.salesRegionInputLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesRegion}
                    onChange={(e) => setNewSalesRegion(e.target.value)}
                    placeholder={copy.salesRegionPlaceholder}
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateSalesForm(false)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={creatingSales}
                  className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {creatingSales ? copy.btnSaving : copy.btnSaveSales}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#E0F2FE]/70 border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                    <th className="py-3 px-4">{copy.thSalesName}</th>
                    <th className="py-3 px-4">{copy.thUserId}</th>
                    <th className="py-3 px-4">{copy.thSalesRegion}</th>
                    <th className="py-3 px-4 text-center">{copy.thActiveStores}</th>
                    <th className="py-3 px-4 text-center">{copy.thPendingCount}</th>
                    <th className="py-3 px-4">{copy.thStatus}</th>
                    <th className="py-3 px-4 text-right">{copy.thSettings}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {salesAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        {copy.emptySalesAccounts}
                      </td>
                    </tr>
                  ) : (
                    salesAccounts.map((acc) => {
                      const activeCount = stores.filter(
                        (s) =>
                          (s.createdBySalesId || '').toLowerCase() === acc.userId.toLowerCase()
                      ).length;
                      const pendingCount = storeRequests.filter(
                        (r) =>
                          r.status === 'pending' &&
                          r.createdBySalesId.toLowerCase() === acc.userId.toLowerCase()
                      ).length;

                      return (
                        <tr key={acc.id} className="hover:bg-[#F0F9FF]/70 transition-colors">
                          <td className="py-3 px-4 font-bold text-[#1E293B]">{acc.name}</td>
                          <td className="py-3 px-4 font-mono text-xs text-[#0284C7]">
                            {acc.userId}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#475569]">
                            {acc.region}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">
                            {activeCount}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold text-amber-700">
                            {pendingCount}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                                acc.isActive
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {acc.isActive ? copy.badgeSalesActive : copy.badgeSalesInactive}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetSalesTarget(acc);
                                  setResetSalesPassword('');
                                }}
                                className="min-h-[36px] px-3 py-1 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-[#0284C7]" />
                                {copy.btnChangePassword}
                              </button>
                              <button
                                type="button"
                                disabled={salesActionBusyId === acc.id}
                                onClick={() => handleToggleSalesActive(acc)}
                                className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 btn-pastel-spring ${
                                  acc.isActive
                                    ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900'
                                    : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900'
                                }`}
                              >
                                {acc.isActive ? (
                                  <>
                                    <PauseCircle className="w-3.5 h-3.5" />
                                    {copy.btnDisable}
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    {copy.btnEnable}
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: TOKO YANG BERLANGGANAN */}
      {activeTab === 'berlangganan' && (
        <section className="space-y-4">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-0.5 shadow-[0_10px_28px_rgba(148,163,184,0.12)]">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {copy.tabBerlanggananTitle}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">{copy.tabBerlanggananSub}</p>
          </div>

          {activeSubscribers.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center text-[#475569] text-sm shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              {copy.emptyActiveSubscribers}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeSubscribers.map((s) => (
                <article
                  key={s.id}
                  className="bg-white/95 rounded-3xl border border-sky-200 p-5 flex flex-col justify-between space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]"
                >
                  <div>
                    <p className="text-xs font-mono text-[#475569]">User ID: {s.userId}</p>
                    <h3 className="font-display text-lg font-extrabold text-[#1E293B] mt-0.5 leading-snug break-words">
                      {s.name}
                    </h3>
                    <div className="mt-3 rounded-2xl bg-[#F8FAFC] border border-sky-100 p-3 space-y-1.5 text-xs sm:text-sm text-[#475569]">
                      <p className="flex items-start justify-between gap-2">
                        <span>{copy.cardPackageLabel}</span>
                        <span className="font-bold text-[#1E293B] text-right">
                          {(() => {
                            if (!s.subscriptionPlan) return copy.cardActiveStatus;
                            const matchedSub = dynamicStorePlans.find(
                              (p) => p.id === s.subscriptionPlan
                            );
                            if (matchedSub?.hasCustomName) return matchedSub.label;
                            return getPlanLabel(
                              s.subscriptionPlan,
                              matchedSub?.label || copy.cardActiveStatus
                            );
                          })()}
                        </span>
                      </p>
                      <p className="flex items-start justify-between gap-2">
                        <span>{copy.cardValidUntil}</span>
                        <span className="font-mono font-bold text-emerald-700 text-right">
                          {formatDateLocalized(s.subscriptionEndAt)}
                        </span>
                      </p>
                      <p className="flex items-start justify-between gap-2">
                        <span>{copy.cardPaidAdsLabel}</span>
                        <span className="font-bold text-[#0284C7] text-right">{formatAdStatus(s)}</span>
                      </p>
                      <p className="flex items-start justify-between gap-2">
                        <span>{copy.cardSavedProducts}</span>
                        <span className="font-mono font-bold text-[#1E293B] text-right">
                          {copy.productsUnit(s.productCount)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-sky-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-xs font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                    >
                      {copy.btnEditNamePass}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdConfigTarget(s)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-sky-200 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-xs font-bold text-[#0369A1] cursor-pointer btn-pastel-spring"
                    >
                      {copy.btnManagePaidAds}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStopSubscription(s)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer btn-pastel-spring"
                    >
                      {copy.btnStopPackage}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: TOKO BERHENTI BERLANGGANAN + PERPANJANG + MENU IKLAN BERBAYAR */}
      {activeTab === 'berhenti' && (
        <section className="space-y-5">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-0.5 shadow-[0_10px_28px_rgba(148,163,184,0.12)]">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {copy.tabBerhentiTitle}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">{copy.tabBerhentiSub}</p>
          </div>

          {renewTarget && (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-pop">
              <div className="flex items-center justify-between border-b border-sky-100 pb-3">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                    {renewStep === 'form'
                      ? copy.renewTitleForm(renewTarget.name)
                      : renewStep === 'plan'
                        ? copy.renewTitlePlan
                        : renewStep === 'ads_prompt'
                          ? copy.renewTitleAdsPrompt
                          : copy.renewTitleAdsPlan}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    {copy.renewSubtitle(renewTarget.productCount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRenewTarget(null)}
                  className="w-10 h-10 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer btn-pastel-spring"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {renewStep === 'form' && (
                <form onSubmit={handleProceedToRenewPlan} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        {copy.renewStoreNameLabel}
                      </label>
                      <input
                        type="text"
                        required
                        value={renewName}
                        onChange={(e) => setRenewName(e.target.value)}
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        {copy.renewStaffUidLabel}
                      </label>
                      <input
                        type="text"
                        required
                        value={renewUserId}
                        onChange={(e) => setRenewUserId(e.target.value)}
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        {copy.renewStaffPassLabel}
                      </label>
                      <input
                        type="text"
                        value={renewPassword}
                        onChange={(e) => setRenewPassword(e.target.value)}
                        placeholder={copy.keepOldPassPlaceholder}
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-[#E0F2FE]/55 border border-sky-200 p-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        {copy.renewOwnerUidLabel}
                      </label>
                      <input
                        type="text"
                        value={renewOwnerUserId}
                        onChange={(e) => setRenewOwnerUserId(e.target.value)}
                        placeholder={copy.ownerPlaceholder}
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-white text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        {copy.renewOwnerPassLabel}
                      </label>
                      <input
                        type="text"
                        value={renewOwnerPassword}
                        onChange={(e) => setRenewOwnerPassword(e.target.value)}
                        placeholder={copy.keepOldPassPlaceholder}
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-white text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setRenewTarget(null)}
                      className="min-h-[48px] px-5 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                    >
                      {copy.btnCancel}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer shadow-xs btn-pastel-spring"
                    >
                      {copy.btnProceedRenew}
                    </button>
                  </div>
                </form>
              )}

              {renewStep === 'plan' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {dynamicStorePlans.map((plan) => {
                      const hasPromo = plan.discountEnabled && plan.price < plan.basePrice;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          disabled={renewSubmitting}
                          onClick={() => handleConfirmRenewPlan(plan.id)}
                          className="text-left p-5 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] transition-all cursor-pointer flex flex-col justify-between min-h-[144px] disabled:opacity-60 shadow-xs btn-pastel-spring"
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className="font-display font-extrabold text-[#1E293B] text-base leading-snug">
                              {plan.hasCustomName ? plan.label : getPlanLabel(plan.id, plan.label)}
                            </span>
                            <CreditCard className="w-5 h-5 text-[#0284C7] shrink-0" />
                          </div>
                          <div>
                            {hasPromo && (
                              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                <span className="text-xs font-mono text-slate-400 line-through">
                                  {formatRupiah(plan.basePrice)}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                  {plan.discountType === 'percent'
                                    ? `-${plan.discountValue}%`
                                    : `-${formatRupiah(plan.discountAmount)}`}
                                </span>
                              </div>
                            )}
                            <p className="font-mono text-2xl font-extrabold text-[#0284C7] tabular-nums">
                              {plan.priceLabel}
                            </p>
                            <p className="text-xs text-[#475569] mt-1">
                              {copy.renewPlanActivateNote(getAdDurationLabel(plan.months))}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRenewStep('form')}
                    className="text-sm font-bold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    {copy.backToStoreData}
                  </button>
                </div>
              )}

              {(renewStep === 'ads_prompt' || renewStep === 'ads_store_plan') &&
                renderPaidAdsStep(renewTarget, renewStep, setRenewStep, 'renew', () => {
                  handleAssignAdPlan(renewTarget, 'developer', undefined, 'renew', true);
                })}
            </div>
          )}

          {stoppedSubscribers.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center text-[#475569] text-sm shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              {copy.emptyStoppedSubscribers}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stoppedSubscribers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleStartRenewStore(s)}
                  className="text-left bg-white/95 rounded-3xl border border-sky-200 hover:border-[#38BDF8] p-5 transition-all cursor-pointer flex flex-col justify-between space-y-3 shadow-[0_14px_36px_rgba(148,163,184,0.16)] btn-pastel-spring"
                >
                  <div>
                    <p className="text-xs font-mono text-[#475569]">User ID: {s.userId}</p>
                    <h3 className="font-display text-lg font-extrabold text-[#0284C7] mt-0.5">
                      {s.name}
                    </h3>
                    <p className="text-xs font-bold text-rose-700 mt-2">
                      {!s.isActive ? copy.stoppedCardDisabled : copy.stoppedCardExpired} ·{' '}
                      {formatDateLocalized(s.subscriptionEndAt)}
                    </p>
                    <p className="text-xs text-[#475569] mt-1">
                      {copy.stoppedSavedData(s.productCount)}
                    </p>
                  </div>

                  <span className="text-xs font-bold text-[#0284C7] pt-2 border-t border-sky-100">
                    {copy.clickToRenew}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MENU IKLAN BERBAYAR (IKLAN PENGEMBANG & PENGATURAN IKLAN TOKO) */}
      {activeTab === 'iklan' && (
        <section className="space-y-8">
          {/* 10 Video + 10 Banner Image Slot Manager for Developer Ads */}
          <VideoAdsManager
            title={copy.devAdsManagerTitle}
            subtitle={copy.devAdsManagerSubtitle}
            storageMode="server"
            developerLocalFallback={true}
            videoListEndpoint="/api/dev/ads/videos"
            videoUploadEndpointBase="/api/dev/ads/upload"
            videoDeleteEndpointBase="/api/dev/ads/videos"
            bannerListEndpoint="/api/dev/ads/banners"
            bannerUploadEndpointBase="/api/dev/ads/banners/upload"
            bannerDeleteEndpointBase="/api/dev/ads/banners"
            authToken={devToken}
            onUnauthorized={() => setDevToken(null)}
            onAdsChanged={() => {
              recordActivity('iklan', copy.actDevAdsUpdated);
              if (devToken) {
                loadStores(devToken);
              }
              onAdsChanged?.();
              onStoresChanged();
            }}
          />

          {/* Per-store Paid Ad Package Allocation */}
          <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="px-6 py-4 border-b border-sky-100 bg-gradient-to-r from-[#E0F2FE]/60 via-[#ECFDF5]/60 to-[#FEF9C3]/50">
              <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.perStoreAdTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                {copy.perStoreAdSub}
              </p>
            </div>
            <div className="divide-y divide-sky-100">
              {stores.map((s) => (
                <div
                  key={s.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F0F9FF]/50 transition-colors"
                >
                  <div>
                    <p className="font-display font-extrabold text-[#1E293B]">{s.name}</p>
                    <p className="text-xs text-[#475569]">
                      User ID: <span className="font-mono">{s.userId}</span> · {copy.perStoreAdRowMeta}{' '}
                      <strong className="text-[#0284C7]">{formatAdStatus(s)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdConfigTarget(s)}
                    className="min-h-[42px] px-4 py-2 rounded-full bg-[#E0F2FE] border border-sky-200 hover:bg-[#BAE6FD] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 btn-pastel-spring"
                  >
                    <Megaphone className="w-4 h-4 text-[#0284C7]" />
                    {copy.btnChooseAdPackage}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: HAPUS KONSUMEN / PELANGGAN PERMANEN */}
      {activeTab === 'hapus' && (
        <section className="space-y-4">
          <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.tabHapusTitle}
              </h2>
              <p className="text-sm text-[#475569]">
                {copy.tabHapusSub}
              </p>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={deleteSearch}
                onChange={(e) => setDeleteSearch(e.target.value)}
                placeholder={copy.searchStorePlaceholder}
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
              />
            </div>

            <div className="divide-y divide-sky-100 border-t border-sky-100">
              {matchingDeleteStores.length === 0 ? (
                <p className="py-6 text-sm text-[#475569]">
                  {copy.emptyDeleteSearch}
                </p>
              ) : (
                matchingDeleteStores.map((s) => (
                  <div
                    key={s.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-extrabold text-[#1E293B]">{s.name}</p>
                      <p className="text-xs text-[#475569] font-mono">
                        User ID: {s.userId} · {copy.savedProductsCount(s.productCount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 btn-pastel-spring"
                    >
                      <Trash2 className="w-4 h-4" />
                      {copy.btnDeletePermanent}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* CONFIGURE PAID AD MODAL (FROM TAB 2 OR TAB 4) */}
      {adConfigTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] max-h-[92dvh] overflow-y-auto animate-pastel-pop">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-6 py-4 flex items-center justify-between border-b border-sky-200">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {copy.adModalTitle(adConfigTarget.name)}
                </h3>
                <p className="text-xs text-[#475569]">
                  {copy.adModalSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdConfigTarget(null)}
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs font-extrabold text-[#1E293B]">{copy.adModalSection1}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {dynamicAdPlans.map((plan) => {
                  const hasPromo = plan.discountEnabled && plan.price < plan.basePrice;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      disabled={adSaving}
                      onClick={() => handleAssignAdPlan(adConfigTarget, 'store', plan.id, 'modal')}
                      className="text-left p-4 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] cursor-pointer flex flex-col justify-between min-h-[132px] disabled:opacity-60 shadow-xs btn-pastel-spring"
                    >
                      <span className="font-display font-extrabold text-[#1E293B] text-sm leading-snug">
                        {plan.hasCustomName ? plan.label : getPlanLabel(plan.id, plan.label)}
                      </span>
                      <div className="mt-2">
                        {hasPromo && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                            <span className="text-[11px] font-mono text-slate-400 line-through">
                              {formatRupiah(plan.basePrice)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                              {plan.discountType === 'percent'
                                ? `-${plan.discountValue}%`
                                : `-${formatRupiah(plan.discountAmount)}`}
                            </span>
                          </div>
                        )}
                        <p className="font-mono text-lg font-extrabold text-[#0284C7] tabular-nums">
                          {plan.priceLabel}
                        </p>
                        <p className="text-[11px] text-[#475569] mt-0.5">
                          {copy.adModalActiveMonths(getAdDurationLabel(plan.months))}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-[#1E293B]">{copy.adModalSection2}</p>
                  <p className="text-xs text-[#475569]">
                    {copy.adModalSection2Sub}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={adSaving}
                  onClick={() =>
                    handleAssignAdPlan(adConfigTarget, 'developer', undefined, 'modal')
                  }
                  className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs font-extrabold cursor-pointer shrink-0 disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {copy.adModalUseDevAds}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT STORE MODAL */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-2.5 border-b border-sky-200">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] leading-snug break-words">
                {copy.editModalTitle(editTarget.name)}
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStore} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.renewStoreNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.renewStaffUidLabel}
                </label>
                <input
                  type="text"
                  required
                  value={editUserId}
                  onChange={(e) => setEditUserId(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.editNewStaffPassLabel}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder={copy.keepPassPlaceholder}
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-sky-100 space-y-3">
                <p className="text-xs font-extrabold text-[#0369A1]">{copy.ownerMenuAccessTitle}</p>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.renewOwnerUidLabel}
                  </label>
                  <input
                    type="text"
                    value={editOwnerUserId}
                    onChange={(e) => setEditOwnerUserId(e.target.value)}
                    placeholder={copy.ownerPlaceholder}
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.editNewOwnerPassLabel}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={editNewOwnerPassword}
                      onChange={(e) => setEditNewOwnerPassword(e.target.value)}
                      placeholder={copy.keepPassPlaceholder}
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {editSaving ? copy.btnSaving : copy.btnSaveChanges}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PERMANENT DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-rose-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="bg-rose-50 border-b border-rose-200 text-rose-900 px-5 sm:px-6 py-4">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-rose-900">
                {copy.deleteModalTitle}
              </h3>
            </div>
            <div className="p-4 sm:p-6 space-y-4">
              <p className="text-sm text-[#475569] leading-relaxed">
                {copy.deleteModalDescPrefix} <strong className="text-[#1E293B]">{deleteTarget.name}</strong> (User ID:{' '}
                {deleteTarget.userId}). {copy.deleteModalDescSuffix}
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDeleteStore}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {deleting ? copy.btnDeleting : copy.btnConfirmDelete}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL APK VERSION CONFIG MODAL (app_config/version_info) */}
      {showAppVersionModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-sky-200">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#0284C7] shrink-0" />
                  <span>{copy.apkModalTitle}</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  {copy.apkModalSub(CURRENT_APP_VERSION, CURRENT_APP_VERSION_CODE)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAppVersionModal(false)}
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAppVersionConfig} className="p-4 sm:p-6 space-y-4">
              {appVerLoading ? (
                <div className="py-8 text-center text-sm text-[#475569]">
                  {copy.apkModalLoading}
                </div>
              ) : (
                <>
                  {appVerError && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                      {appVerError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.apkLatestVerLabel}
                      </label>
                      <input
                        type="text"
                        value={appVerLatest}
                        onChange={(e) => setAppVerLatest(e.target.value)}
                        placeholder="1.0.1"
                        className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.apkVerCodeLabel}
                      </label>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={appVerCode}
                        onChange={(e) => setAppVerCode(e.target.value)}
                        placeholder="2"
                        className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {copy.apkUrlLabel}
                    </label>
                    <input
                      type="url"
                      value={appVerApkUrl}
                      onChange={(e) => setAppVerApkUrl(e.target.value)}
                      placeholder="https://github.com/username/repo/releases/download/v1.0.1/SmartBabyAssistant.apk"
                      className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {copy.apkNotesLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={appVerNotes}
                      onChange={(e) => setAppVerNotes(e.target.value)}
                      placeholder={copy.apkNotesPlaceholder}
                      className="w-full p-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#E0F2FE]/55 border border-sky-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appVerForce}
                      onChange={(e) => setAppVerForce(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#0284C7]"
                    />
                    <div>
                      <span className="block text-xs font-extrabold text-[#1E293B]">
                        {copy.apkForceLabel}
                      </span>
                      <span className="block text-[11px] text-[#475569] mt-0.5">
                        {copy.apkForceDesc}
                      </span>
                    </div>
                  </label>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAppVersionModal(false)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={appVerLoading || appVerSaving}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {appVerSaving ? copy.btnSaving : copy.btnSaveFirestore}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRICING & PROMO DISCOUNTS MODAL (PER-PACKAGE CUSTOMIZATION) */}
      {showPricingModal && (() => {
        const completedDraft = ensureCompletePricingConfig(pricingDraft);
        const renderPackageEditorCard = (
          category: 'storePlanPackages' | 'adPlanPackages',
          pid: SubscriptionPlanId,
          accent: 'mint' | 'sky'
        ) => {
          const pkg = completedDraft[category]![pid];
          const calc = computePackageFinalPrice(pkg);
          const months = pid === '3_months' ? 3 : pid === '6_months' ? 6 : 12;
          const borderAccent = accent === 'mint' ? 'border-emerald-200/90' : 'border-sky-200';
          const pillAccent =
            accent === 'mint'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-sky-50 text-[#0369A1] border-sky-200';

          return (
            <div
              key={`${category}-${pid}`}
              className={`rounded-3xl bg-white border ${borderAccent} p-4 space-y-3.5 shadow-[0_8px_20px_rgba(148,163,184,0.12)]`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`px-3 py-1 rounded-full border text-[11px] font-extrabold ${pillAccent}`}
                >
                  {getAdDurationLabel(months)}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    updatePackageDraft(category, pid, {
                      discountEnabled: !pkg.discountEnabled,
                    })
                  }
                  aria-pressed={pkg.discountEnabled}
                  className={`min-h-[34px] px-3 py-1 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all btn-pastel-spring ${
                    pkg.discountEnabled
                      ? 'bg-[#DCFCE7] border-emerald-300 text-emerald-900 shadow-2xs'
                      : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      pkg.discountEnabled ? 'bg-emerald-600' : 'bg-slate-400'
                    }`}
                  />
                  {copy.pricingDiscountToggleLabel}:{' '}
                  {pkg.discountEnabled ? copy.pricingDiscountActive : copy.pricingDiscountInactive}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.pricingPkgNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={pricingDraft[category]?.[pid]?.name ?? pkg.name}
                    onChange={(e) =>
                      updatePackageDraft(category, pid, { name: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm font-semibold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.pricingBasePriceLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000000}
                    value={pkg.price}
                    onChange={(e) =>
                      updatePackageDraft(category, pid, {
                        price: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm font-mono font-bold outline-none"
                  />
                </div>
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-3 transition-opacity ${
                  pkg.discountEnabled ? 'opacity-100' : 'opacity-55'
                }`}
              >
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.pricingDiscountTypeLabel}
                  </label>
                  <select
                    disabled={!pkg.discountEnabled}
                    value={pkg.discountType}
                    onChange={(e) =>
                      updatePackageDraft(category, pid, {
                        discountType: e.target.value as PlanDiscountType,
                      })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold disabled:bg-slate-100 outline-none"
                  >
                    <option value="percent">{copy.discPercent}</option>
                    <option value="nominal">{copy.discNominal}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.pricingDiscountValLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={pkg.discountType === 'percent' ? 100 : 1000000000}
                    disabled={!pkg.discountEnabled}
                    value={pkg.discountValue}
                    onChange={(e) =>
                      updatePackageDraft(category, pid, {
                        discountValue: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono font-bold disabled:bg-slate-100 outline-none"
                  />
                </div>
              </div>

              {/* Real-time Final Price Preview */}
              <div className="rounded-2xl bg-gradient-to-r from-[#F0F9FF] via-[#F0FDF4] to-[#FFFBEB] border border-sky-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-[#475569]">
                    {copy.pricingFinalPricePreview}
                  </p>
                  {calc.isDiscountActive ? (
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="text-xs font-mono text-slate-400 line-through">
                        {formatRupiah(calc.basePrice)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                        {pkg.discountType === 'percent'
                          ? `-${pkg.discountValue}% · `
                          : ''}
                        {copy.pricingSaveAmount(formatRupiah(calc.discountAmount))}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {copy.pricingNoDiscountApplied}
                    </p>
                  )}
                </div>

                <p className="font-mono text-lg sm:text-xl font-black text-[#0369A1] tabular-nums">
                  {formatRupiah(calc.finalPrice)}
                </p>
              </div>
            </div>
          );
        };

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-3xl max-w-4xl w-full border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.34)] max-h-[94dvh] flex flex-col overflow-hidden animate-pastel-pop">
              <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-sky-200 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] flex items-center gap-2 leading-snug">
                    <BadgePercent className="w-5 h-5 text-[#B45309] shrink-0" />
                    <span className="break-words">{copy.pricingModalTitle}</span>
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5 leading-snug">
                    {copy.pricingModalSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPricingModal(false)}
                  className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePricingConfig} className="flex flex-col min-h-0 flex-1">
                <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1">
                  {pricingError && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
                      {pricingError}
                    </div>
                  )}

                  {/* Category 1: Paket Toko Terdaftar */}
                  <section className="rounded-3xl bg-gradient-to-br from-[#F0FDF4]/90 to-[#F8FAFC] border border-emerald-200/80 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] flex items-center gap-2">
                          <Store className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{copy.pricingSection1}</span>
                        </h4>
                        <p className="text-xs text-[#475569] mt-0.5">{copy.pricingSection1Sub}</p>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {SUBSCRIPTION_PLAN_IDS.map((pid) =>
                        renderPackageEditorCard('storePlanPackages', pid, 'mint')
                      )}
                    </div>
                  </section>

                  {/* Category 2: Paket Iklan Berbayar */}
                  <section className="rounded-3xl bg-gradient-to-br from-[#E0F2FE]/65 to-[#F8FAFC] border border-sky-200 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] flex items-center gap-2">
                          <Megaphone className="w-4 h-4 text-[#0284C7] shrink-0" />
                          <span>{copy.pricingSection2}</span>
                        </h4>
                        <p className="text-xs text-[#475569] mt-0.5">{copy.pricingSection2Sub}</p>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {SUBSCRIPTION_PLAN_IDS.map((pid) =>
                        renderPackageEditorCard('adPlanPackages', pid, 'sky')
                      )}
                    </div>
                  </section>
                </div>

                {/* Sticky Footer Actions */}
                <div className="px-4 sm:px-6 py-3.5 border-t border-sky-200 bg-white/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pricingSaving}
                    onClick={() => {
                      setPricingDraft(ensureCompletePricingConfig(DEFAULT_PRICING_CONFIG));
                      setPricingError('');
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 btn-pastel-spring"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {copy.pricingResetDefaultBtn}
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setShowPricingModal(false)}
                      className="min-h-[44px] px-4 sm:px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                    >
                      {copy.btnCancel}
                    </button>
                    <button
                      type="submit"
                      disabled={pricingSaving}
                      className="min-h-[44px] px-5 sm:px-6 py-2 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                    >
                      {pricingSaving ? copy.btnSaving : copy.btnSavePricing}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* RESET SALES PASSWORD MODAL */}
      {resetSalesTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-2.5 border-b border-sky-200">
              <h3 className="font-display text-base sm:text-lg font-extrabold leading-snug break-words">
                {copy.resetSalesModalTitle(resetSalesTarget.name)}
              </h3>
              <button
                type="button"
                onClick={() => setResetSalesTarget(null)}
                className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSalesPassword} className="p-4 sm:p-6 space-y-4">
              <p className="text-xs text-[#475569]">
                {copy.resetSalesUidPrefix}{' '}
                <strong className="font-mono text-[#1E293B]">{resetSalesTarget.userId}</strong>
              </p>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.resetSalesNewPassLabel}
                </label>
                <input
                  type="text"
                  required
                  value={resetSalesPassword}
                  onChange={(e) => setResetSalesPassword(e.target.value)}
                  placeholder={copy.salesPassPlaceholder}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetSalesTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-sm font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={resettingSalesPass}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {resettingSalesPass ? copy.btnSaving : copy.btnSavePassword}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ACCEPT / APPROVE STORE REQUEST MODAL */}
      {approveModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-xl w-full border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] max-h-[92dvh] overflow-y-auto animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-sky-200">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-extrabold flex items-center gap-2 text-[#1E293B] leading-snug">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span className="break-words">{copy.approveModalTitle(approveModalTarget.storeName)}</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5 leading-snug break-words">
                  Sales: {approveModalTarget.createdBySalesName} ({approveModalTarget.createdBySalesId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApproveModalTarget(null)}
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmApproveRequest} className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-sky-200 rounded-2xl p-3.5">
                <div>
                  <span className="text-[#475569]">{copy.staffUidLabel}</span>{' '}
                  <strong className="font-mono text-[#1E293B]">{approveModalTarget.staffUserId}</strong>
                </div>
                <div>
                  <span className="text-[#475569]">{copy.ownerUidLabel}</span>{' '}
                  <strong className="font-mono text-[#0284C7]">{approveModalTarget.ownerUserId}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.approveSubPlanLabel}
                  </label>
                  <select
                    value={approveSubPlan}
                    onChange={(e) => setApproveSubPlan(e.target.value as SubscriptionPlanId)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    {dynamicStorePlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.hasCustomName ? p.label : getPlanLabel(p.id, p.label)} ({p.priceLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.approveAdModeLabel}
                  </label>
                  <select
                    value={approveAdMode}
                    onChange={(e) => setApproveAdMode(e.target.value as AdOwnerType)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    <option value="store">{copy.approveAdStoreOpt}</option>
                    <option value="developer">{copy.approveAdDevOpt}</option>
                    <option value="none">{copy.approveAdNoneOpt}</option>
                  </select>
                </div>
              </div>

              {approveAdMode === 'store' && (
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.approveAdDurLabel}
                  </label>
                  <select
                    value={approveAdPlan}
                    onChange={(e) => setApproveAdPlan(e.target.value as SubscriptionPlanId)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    {dynamicAdPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.hasCustomName ? p.label : getPlanLabel(p.id, p.label)} ({p.priceLabel})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.approveExtraDiscLabel}
                  </label>
                  <select
                    value={approveDiscountType}
                    onChange={(e) => setApproveDiscountType(e.target.value as DiscountType)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    <option value="none">{copy.discNone}</option>
                    <option value="percent">{copy.discPercent}</option>
                    <option value="nominal">{copy.discNominal}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.approveDiscValLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={approveDiscountType === 'percent' ? 100 : 1000000000}
                    disabled={approveDiscountType === 'none'}
                    value={approveDiscountVal}
                    onChange={(e) => setApproveDiscountVal(e.target.value)}
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono disabled:bg-slate-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.approvePayNoteLabel}
                </label>
                <input
                  type="text"
                  value={approvePaymentNote}
                  onChange={(e) => setApprovePaymentNote(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-[#F8FAFC] text-[#1E293B] text-sm outline-none"
                />
              </div>

              <div className="rounded-2xl bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border border-sky-200 p-3.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#1E293B] inline-flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-[#0284C7]" />
                  {copy.approveTotalLabel}
                </span>
                <span className="font-mono text-lg font-black text-[#0369A1]">
                  {formatRupiah(
                    applyDiscountToAmount(
                      (dynamicStorePlans.find((p) => p.id === approveSubPlan)?.price || 0) +
                        (approveAdMode === 'store'
                          ? dynamicAdPlans.find((p) => p.id === approveAdPlan)?.price || 0
                          : 0),
                      approveDiscountType,
                      Math.max(0, Math.round(Number(approveDiscountVal) || 0))
                    )
                  )}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveModalTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-sm font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={Boolean(approvingReqId)}
                  className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border border-emerald-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {approvingReqId ? copy.approvingStoreBtn : copy.btnConfirmAccept}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REJECT STORE REQUEST MODAL */}
      {rejectModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-rose-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="bg-rose-50 border-b border-rose-200 text-rose-900 px-5 sm:px-6 py-4">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-rose-900">
                {copy.rejectModalTitle(rejectModalTarget.storeName)}
              </h3>
            </div>
            <form onSubmit={handleConfirmRejectRequest} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.rejectReasonInputLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReasonInput}
                  onChange={(e) => setRejectReasonInput(e.target.value)}
                  placeholder={copy.rejectReasonPlaceholder}
                  className="w-full p-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-sm font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                >
                  {copy.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={rejectingReq}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {rejectingReq ? copy.btnProcessing : copy.btnConfirmReject}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAYMENT PROOF IMAGE LIGHTBOX */}
      {proofPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setProofPreviewUrl('')}
        >
          <div
            className="relative max-w-xl w-full max-h-[92dvh] overflow-y-auto bg-white rounded-3xl border border-sky-200 p-3 shadow-xl animate-pastel-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setProofPreviewUrl('')}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shadow-xs btn-pastel-spring"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={proofPreviewUrl}
              alt={copy.paymentProofAlt}
              className="w-full max-h-[75vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </main>
  );
};
