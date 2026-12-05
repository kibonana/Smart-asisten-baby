import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  CheckCircle2,
  ClipboardCheck,
  Clock,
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
  DEFAULT_PRICING_CONFIG,
  formatDateId,
  formatRupiah,
  SUBSCRIPTION_PLANS,
} from '../constants/categories';
import {
  exportDeveloperBackupJson,
  getDevMediaBlobsForRestore,
  importDeveloperBackupJson,
  loadDeveloperDeviceSnapshot,
  recordLocalDeveloperActivity,
  revokeDevMediaUrls,
  saveOfflineDevVerifier,
  syncDeveloperDataToDevice,
  verifyOfflineDevLogin,
} from '../storage/developerDeviceDb';
import {
  loadCachedPricingConfig,
  saveCachedPricingConfig,
} from '../storage/salesDeviceDb';
import { isFirebaseConfigured } from '../services/firebase';
import {
  approveStoreRequestInFirestore,
  createSalesAccountInFirestore,
  deleteStoreWithSubcollectionsFromFirestore,
  fetchAppVersionInfoFromFirestore,
  fetchDeveloperAdsFromFirestore,
  fetchPricingConfigFromFirestore,
  listSalesAccountsFromFirestore,
  listStoreRequestsFromFirestore,
  listStoresFromFirestore,
  rejectStoreRequestInFirestore,
  subscribeAllStoreRequestsInFirestore,
  subscribePricingConfigInFirestore,
  subscribeSalesAccountsInFirestore,
  syncStoreCredentialVerifierToFirestore,
  updateSalesAccountPasswordInFirestore,
  updateSalesAccountStatusInFirestore,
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

const DEV_TAB_LABELS: Record<DevTab, string> = {
  pelanggan: 'Pelanggan',
  antrean: 'Antrean Pengajuan',
  sales: 'Akun Sales',
  berlangganan: 'Toko Berlangganan',
  berhenti: 'Toko Berhenti Berlangganan',
  iklan: 'Iklan Berbayar',
  hapus: 'Hapus Konsumen',
};

function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '-';
  return dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAdStatus(store: StoreAdminRecord): string {
  if (store.adMode === 'store' && store.isAdPackageValid) {
    const planLabel =
      AD_SUBSCRIPTION_PLANS.find((p) => p.id === store.adPlan)?.label || 'Aktif';
    return `Iklan Toko (${planLabel}) s/d ${formatDateId(store.adEndAt)}`;
  }
  if (store.adMode === 'store' && !store.isAdPackageValid) {
    return 'Paket Iklan Toko Habis';
  }
  if (store.adMode === 'developer') {
    return 'Iklan Pengembang Aktif';
  }
  return 'Belum Diatur';
}

function formatFriendlyDevError(err: unknown, fallback: string): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('insufficient permissions')) {
          return `Akses Firestore ditolak${parsed.path ? ` (${parsed.path})` : ''}. Pastikan aturan Firebase sudah aktif dan coba lagi.`;
        }
        return parsed.error;
      }
    } catch {
      // fall through
    }
  }
  return raw;
}

export const DeveloperPortalView: React.FC<DeveloperPortalViewProps> = ({
  initialDevToken = null,
  onBackHome,
  onLogoutDeveloper,
  onStoresChanged,
  onAdsChanged,
  onAppVersionUpdated,
}) => {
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
  const [pricingDraft, setPricingDraft] = useState<PricingConfigRecord>(DEFAULT_PRICING_CONFIG);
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
        err instanceof Error ? err.message : 'Gagal memuat pengaturan versi dari Firebase.'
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
        text: `Pengaturan update APK v${saved.latest_version} (Build #${saved.version_code}) berhasil disimpan ke Firebase Firestore.`,
      });
      await recordActivity(
        activeTab,
        `Memperbarui konfigurasi update APK v${saved.latest_version} (#${saved.version_code})`
      );
      onAppVersionUpdated?.();
    } catch (err: unknown) {
      setAppVerError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan update APK.'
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

        if (token === 'offline-dev') {
          if (localSnap) {
            setStores(localSnap.stores);
            setLastDeviceSyncedAt(localSnap.lastSyncedAt || '');
            if (options?.isInitialLoginSync && localSnap.state?.lastTab) {
              setActiveTab(localSnap.state.lastTab);
            }
            setLastActivity(
              localSnap.state?.lastActivityText
                ? localSnap.state
                : {
                    lastTab: localSnap.state?.lastTab || 'pelanggan',
                    lastActivityText: 'Masuk panel Pengembang (Mode Offline)',
                    lastUpdatedAt: new Date().toISOString(),
                  }
            );
          }
          return;
        }

        const res = await fetch('/api/dev/sync', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          setDevToken(null);
          setAuthError('Sesi Pengembang telah berakhir. Silakan masuk kembali.');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menyinkronkan data pengembang.');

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
            if (refreshedRes.ok) {
              const refreshed = await refreshedRes.json();
              serverStores = (refreshed.stores || []) as StoreAdminRecord[];
              serverVideos = (refreshed.videos || []) as AdVideoRecord[];
              serverBanners = (refreshed.banners || []) as AdBannerRecord[];
              serverState = refreshed.state as DeveloperStateRecord | undefined;
              serverBackupRows = (refreshed.storeBackupRows || []) as DeveloperStoreBackupRow[];
            }
            if (missingBackupRows.length > 0 || shouldRestoreMedia) {
              setNotice({
                type: 'ok',
                text: 'Data toko & iklan Pengembang otomatis dipulihkan dan disinkronkan dari perangkat Pengembang.',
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
          setNotice({ type: 'err', text: err?.message || 'Gagal memuat data pengembang.' });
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
        fetch('/api/dev/activity', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({ lastTab: tab, lastActivityText: activityText }),
        })
          .then(async (r) => {
            if (r.ok) {
              const d = await r.json();
              if (d?.state) setLastActivity(d.state);
            }
          })
          .catch(() => {});
      }
    },
    [devToken]
  );

  const handleSelectTab = (tab: DevTab) => {
    setActiveTab(tab);
    setRenewTarget(null);
    recordActivity(tab, `Membuka menu ${DEV_TAB_LABELS[tab]}`);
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
      setAuthError('Masukkan password pengembang.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/dev/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: cleanPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password pengembang salah.');
      await saveOfflineDevVerifier(cleanPass).catch(() => {});
      setDevToken(data.token);
      setDevPasswordInput('');
    } catch (err: any) {
      const isNetworkErr =
        err instanceof TypeError || String(err?.message || '').toLowerCase().includes('fetch');
      if (isNetworkErr) {
        const offlineRes = await verifyOfflineDevLogin('280308', cleanPass);
        if (offlineRes.ok) {
          setDevToken('offline-dev');
          setDevPasswordInput('');
          return;
        }
      }
      setAuthError(err?.message || 'Gagal masuk.');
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
        text: 'File backup seluruh data Pengembang berhasil diunduh dari perangkat ini.',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal membuat file backup Pengembang.' });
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
        text: `Berhasil memulihkan ${imported.storesCount} data toko dan ${imported.mediaCount} media iklan ke perangkat ini.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memulihkan file backup Pengembang.' });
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
      const res = await fetch('/api/dev/stores/register', {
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
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mendaftarkan toko.');

      const enrichedStore: StoreAdminRecord = {
        ...(data.store as StoreAdminRecord),
        discountType: payload.discountType,
        discountValue: payload.discountValue,
        finalTotalPrice: payload.finalTotalPrice,
        paymentNote: payload.paymentNote,
      };

      if (isFirebaseConfigured && data.store) {
        await upsertStoreInFirestore(enrichedStore).catch(() => {});
        await syncStoreCredentialVerifierToFirestore(
          enrichedStore,
          'staff',
          payload.staffUserId,
          payload.staffPassword
        ).catch(() => {});
        await syncStoreCredentialVerifierToFirestore(
          enrichedStore,
          'owner',
          payload.ownerUserId,
          payload.ownerPassword
        ).catch(() => {});
      }

      setShowRegisterForm(false);
      setNotice({
        type: 'ok',
        text: `Toko "${enrichedStore.name}" berhasil didaftarkan dan langsung aktif (Total: ${formatRupiah(
          payload.finalTotalPrice
        )}).`,
      });
      await recordActivity(
        'pelanggan',
        `Mendaftarkan toko baru "${enrichedStore.name}" (${enrichedStore.userId})`
      );
      await loadStores(devToken);
      onStoresChanged(enrichedStore as StorePublicInfo);
      if (payload.adMode === 'developer' || payload.adMode === 'store') {
        onAdsChanged?.();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mendaftarkan toko.';
      setNotice({ type: 'err', text: msg });
      throw err;
    } finally {
      setRegSubmitting(false);
    }
  };

  // --- PRICING CONFIG MODAL HANDLERS ---
  const openPricingModal = () => {
    setPricingDraft({
      storePlans: { ...pricingConfig.storePlans },
      adPlans: { ...pricingConfig.adPlans },
      storeDiscountType: pricingConfig.storeDiscountType,
      storeDiscountValue: pricingConfig.storeDiscountValue,
      adDiscountType: pricingConfig.adDiscountType,
      adDiscountValue: pricingConfig.adDiscountValue,
      updatedAt: pricingConfig.updatedAt,
    });
    setPricingError('');
    setShowPricingModal(true);
  };

  const handleSavePricingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setPricingError('');
    setPricingSaving(true);
    try {
      const saved = isFirebaseConfigured
        ? await upsertPricingConfigInFirestore(pricingDraft)
        : { ...pricingDraft, updatedAt: new Date().toISOString() };
      setPricingConfig(saved);
      saveCachedPricingConfig(saved);
      setShowPricingModal(false);
      setNotice({
        type: 'ok',
        text: 'Pengaturan harga Paket Toko, Paket Iklan, dan Promo Diskon berhasil disimpan dan langsung sinkron ke Sales.',
      });
      await recordActivity(activeTab, 'Memperbarui harga paket toko, paket iklan & diskon');
    } catch (err: unknown) {
      setPricingError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan harga.');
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
        text: `Akun Sales "${created.name}" (${created.userId}) untuk wilayah ${created.region} berhasil dibuat.`,
      });
      await recordActivity('sales', `Membuat akun Sales "${created.name}" (${created.userId})`);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, 'Gagal membuat akun Sales.'),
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
        text: nextActive
          ? `Akun Sales "${sales.name}" diaktifkan kembali.`
          : `Akun Sales "${sales.name}" dinonaktifkan.`,
      });
      await recordActivity(
        'sales',
        `${nextActive ? 'Mengaktifkan' : 'Menonaktifkan'} akun Sales "${sales.name}"`
      );
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, 'Gagal mengubah status akun Sales.'),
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
        text: `Password login Sales "${resetSalesTarget.name}" (${resetSalesTarget.userId}) berhasil diperbarui.`,
      });
      await recordActivity(
        'sales',
        `Mengganti password akun Sales "${resetSalesTarget.name}"`
      );
      setResetSalesTarget(null);
      setResetSalesPassword('');
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: formatFriendlyDevError(err, 'Gagal mengganti password Sales.'),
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
        reviewedBy: 'Pengembang',
      });

      setApproveModalTarget(null);
      setNotice({
        type: 'ok',
        text: `Pengajuan toko "${req.storeName}" dari Sales ${req.createdBySalesName} berhasil DISETUJUI & DIAKTIFKAN (Store ID #${approved.approvedStoreId}). Pemilik & Pegawai toko sudah dapat langsung login.`,
      });
      await recordActivity(
        'antrean',
        `Menyetujui pendaftaran toko "${req.storeName}" (Sales: ${req.createdBySalesName}) -> Store ID #${approved.approvedStoreId}`
      );
      await loadStores(devToken);
      onStoresChanged(approved.store as StorePublicInfo);
      onAdsChanged?.();
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyetujui pengajuan toko.',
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
        rejectReasonInput.trim() || 'Data pengajuan belum memenuhi persyaratan.',
        'Pengembang'
      );
      setNotice({
        type: 'ok',
        text: `Pengajuan toko "${rejectModalTarget.storeName}" ditandai Ditolak.`,
      });
      await recordActivity(
        'antrean',
        `Menolak pengajuan toko "${rejectModalTarget.storeName}" (${rejectModalTarget.createdBySalesName})`
      );
      setRejectModalTarget(null);
      setRejectReasonInput('');
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menolak pengajuan toko.',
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
      const res = await fetch(`/api/dev/stores/${targetStore.id}/ad-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({ mode, planId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan paket iklan.');
      if (isFirebaseConfigured && data.store) {
        await upsertStoreInFirestore(data.store as StoreAdminRecord).catch(() => {});
      }

      if (origin === 'register') {
        setShowRegisterForm(false);
      } else if (origin === 'renew') {
        setRenewTarget(null);
      } else {
        setAdConfigTarget(null);
      }

      if (mode === 'store') {
        const planLabel =
          AD_SUBSCRIPTION_PLANS.find((p) => p.id === planId)?.label || 'Aktif';
        setNotice({
          type: 'ok',
          text: `Paket Iklan Toko (${planLabel}) untuk "${data.store.name}" aktif! Menu Iklan Berbayar (10 Video + 10 Banner Gambar) otomatis muncul di portal Pegawai Toko tersebut.`,
        });
        await recordActivity(
          stayOnCurrentTab ? activeTab : 'iklan',
          `Mengaktifkan paket Iklan Toko (${planLabel}) untuk "${data.store.name}"`
        );
      } else {
        setNotice({
          type: 'ok',
          text: stayOnCurrentTab
            ? `Toko "${data.store.name}" aktif dan fitur Iklan Pengembang otomatis diaktifkan.`
            : `Mode Iklan Pengembang diaktifkan untuk "${data.store.name}". Silakan unggah hingga 10 video & 10 banner gambar pengembang di bawah ini.`,
        });
        if (!stayOnCurrentTab) {
          setActiveTab('iklan');
        }
        await recordActivity(
          stayOnCurrentTab ? activeTab : 'iklan',
          `Mengaktifkan Iklan Pengembang untuk "${data.store.name}"`
        );
      }

      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal mengatur iklan berbayar.' });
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
      setNotice({ type: 'err', text: 'Nama toko dan User ID pegawai wajib diisi.' });
      return;
    }
    if (renewPassword.trim() && renewPassword.trim().length < 4) {
      setNotice({ type: 'err', text: 'Password pegawai baru minimal 4 karakter.' });
      return;
    }
    if (renewOwnerPassword.trim() && renewOwnerPassword.trim().length < 4) {
      setNotice({ type: 'err', text: 'Password Menu Owner baru minimal 4 karakter.' });
      return;
    }
    if (
      renewOwnerUserId.trim() &&
      renewUserId.trim().toLowerCase() === renewOwnerUserId.trim().toLowerCase()
    ) {
      setNotice({
        type: 'err',
        text: 'User ID Pegawai Toko dan User ID Menu Owner tidak boleh sama.',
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
      const res = await fetch(`/api/dev/stores/${renewTarget.id}/renew`, {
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
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperpanjang berlangganan.');
      if (isFirebaseConfigured && data.store) {
        const renewedStore = data.store as StoreAdminRecord;
        await upsertStoreInFirestore(renewedStore).catch(() => {});
        if (renewPassword.trim()) {
          await syncStoreCredentialVerifierToFirestore(
            renewedStore,
            'staff',
            renewUserId.trim(),
            renewPassword.trim()
          ).catch(() => {});
        }
        if (renewOwnerPassword.trim()) {
          await syncStoreCredentialVerifierToFirestore(
            renewedStore,
            'owner',
            renewOwnerUserId.trim() || renewedStore.ownerUserId || '',
            renewOwnerPassword.trim()
          ).catch(() => {});
        }
      }
      setRenewTarget(data.store);
      setRenewStep('ads_prompt');
      setNotice({
        type: 'ok',
        text: `Langganan "${data.store.name}" berhasil diperpanjang! Pilih opsi Iklan Berbayar di bawah atau lewati.`,
      });
      await recordActivity('berhenti', `Memperpanjang langganan toko "${data.store.name}"`);
      await loadStores(devToken);
      onStoresChanged(data.store as StorePublicInfo);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memperpanjang langganan.' });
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
      const res = await fetch(`/api/dev/stores/${editTarget.id}`, {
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
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui toko.');
      if (isFirebaseConfigured && data.store) {
        const editedStore = data.store as StoreAdminRecord;
        await upsertStoreInFirestore(editedStore).catch(() => {});
        if (editNewPassword.trim()) {
          await syncStoreCredentialVerifierToFirestore(
            editedStore,
            'staff',
            editUserId.trim(),
            editNewPassword.trim()
          ).catch(() => {});
        }
        if (editNewOwnerPassword.trim()) {
          await syncStoreCredentialVerifierToFirestore(
            editedStore,
            'owner',
            editOwnerUserId.trim() || editedStore.ownerUserId || '',
            editNewOwnerPassword.trim()
          ).catch(() => {});
        }
      }
      setEditTarget(null);
      setNotice({ type: 'ok', text: `Data toko "${data.store.name}" berhasil diperbarui.` });
      await recordActivity(activeTab, `Memperbarui data toko "${data.store.name}"`);
      await loadStores(devToken);
      onStoresChanged(data.store as StorePublicInfo);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memperbarui data toko.' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleActive = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      const res = await fetch(`/api/dev/stores/${store.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({ isActive: !store.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status toko.');
      if (isFirebaseConfigured && data.store) {
        await upsertStoreInFirestore(data.store as StoreAdminRecord).catch(() => {});
      }
      setNotice({
        type: 'ok',
        text: data.store.isActive
          ? `Toko "${data.store.name}" diaktifkan kembali.`
          : `Toko "${data.store.name}" dinonaktifkan (tidak dapat diakses sampai diaktifkan).`,
      });
      await recordActivity(
        'pelanggan',
        data.store.isActive
          ? `Mengaktifkan kembali toko "${data.store.name}"`
          : `Menonaktifkan sementara toko "${data.store.name}"`
      );
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal mengubah status toko.' });
    }
  };

  const handleStopSubscription = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      const res = await fetch(`/api/dev/stores/${store.id}/expire`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${devToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghentikan paket langganan.');
      if (isFirebaseConfigured && data.store) {
        await upsertStoreInFirestore(data.store as StoreAdminRecord).catch(() => {});
      }
      setNotice({
        type: 'ok',
        text: `Masa paket "${data.store.name}" dihentikan dan dipindahkan ke daftar Toko Berhenti Berlangganan.`,
      });
      await recordActivity('berlangganan', `Menghentikan paket langganan "${data.store.name}"`);
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal menghentikan langganan.' });
    }
  };

  // --- PERMANENT DELETE ---
  const handleConfirmDeleteStore = async () => {
    if (!devToken || !deleteTarget) return;
    setDeleting(true);
    const deletedStoreId = deleteTarget.id;
    const deletedStoreName = deleteTarget.name;
    try {
      const res = await fetch(`/api/dev/stores/${deletedStoreId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${devToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus toko.');
      if (isFirebaseConfigured) {
        await deleteStoreWithSubcollectionsFromFirestore(deletedStoreId).catch(() => {});
      }
      setNotice({
        type: 'ok',
        text: `Seluruh data "${deletedStoreName}" telah dihapus permanen dari penyimpanan.`,
      });
      await recordActivity('hapus', `Menghapus permanen data toko "${deletedStoreName}"`);
      setDeleteTarget(null);
      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal menghapus permanen.' });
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
              Menu Iklan Berbayar untuk &ldquo;{targetStore.name}&rdquo;
            </h4>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              Pilih jenis iklan video yang akan tampil di bagian atas &amp; bawah halaman utama
              aplikasi (menggantikan gambar bayi):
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
                <span className="font-display font-extrabold text-lg text-[#0284C7]">Iklan Toko</span>
                <Store className="w-5 h-5 text-[#0284C7]" />
              </div>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Pilih paket iklan toko (3, 6, atau 12 bulan). Setelah dipilih, menu{' '}
                <strong>Iklan Berbayar</strong> (10 video + 10 banner gambar) otomatis muncul di
                portal Pegawai Toko.
              </p>
              <span className="inline-block text-xs font-bold text-[#0284C7] pt-1">
                Pilih Paket Iklan Toko →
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
                  Iklan Pengembang
                </span>
                <Film className="w-5 h-5 text-emerald-700" />
              </div>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Pengembang mengelola langsung hingga 10 video (maks. 60 dtk) &amp; 10 banner gambar
                iklan yang tayang otomatis di beranda toko.
              </p>
              <span className="inline-block text-xs font-bold text-emerald-700 pt-1">
                Buka Upload Iklan Pengembang →
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#475569]">
              Jika dilewati, fitur <strong>Iklan Pengembang</strong> otomatis diaktifkan untuk toko
              ini.
            </p>
            <button
              type="button"
              disabled={adSaving}
              onClick={onSkip}
              className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-xs font-bold cursor-pointer disabled:opacity-60 btn-pastel-spring"
            >
              {adSaving ? 'Mengaktifkan...' : 'Lewati (Tanpa Paket Iklan)'}
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {AD_SUBSCRIPTION_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                disabled={adSaving}
                onClick={() => handleAssignAdPlan(targetStore, 'store', plan.id, origin)}
                className="text-left p-5 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] transition-all cursor-pointer flex flex-col justify-between min-h-[136px] disabled:opacity-60 shadow-xs btn-pastel-spring"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-extrabold text-[#1E293B] text-lg">
                    Iklan Toko · {plan.label}
                  </span>
                  <CreditCard className="w-5 h-5 text-[#0284C7]" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-extrabold text-[#0284C7] tabular-nums">
                    {plan.priceLabel}
                  </p>
                  <p className="text-xs text-[#475569] mt-1">
                    Aktifkan fitur 10 video di menu Pegawai Toko ({plan.months} bln)
                  </p>
                </div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStep('ads_prompt')}
            className="text-sm font-bold text-[#0284C7] hover:underline cursor-pointer"
          >
            ← Kembali ke Pilihan Iklan Toko / Pengembang
          </button>
        </div>
      )}
    </div>
  );

  // --- PASSWORD GATE SCREEN ---
  if (!devToken) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[48px] px-5 py-2.5 rounded-full bg-white/95 border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(148,163,184,0.18)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            Kembali ke Beranda
          </button>
        </div>

        <section className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_46px_rgba(148,163,184,0.22)] animate-pastel-pop">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 flex items-center justify-center mb-5 shadow-sm mascot-nod">
            <ShieldCheck className="w-7 h-7 text-[#0369A1]" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#1E293B] mb-1.5">
            Akses Pengembang
          </h1>
          <p className="text-sm text-[#475569] mb-6 leading-relaxed">
            Area ini terkunci khusus Pemilik Aplikasi untuk mendaftarkan toko pelanggan, mengatur
            paket langganan, iklan berbayar, serta mengelola akses seluruh toko.
          </p>

          {authError && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {authError}
            </div>
          )}

          <form onSubmit={handleDevLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-[#1E293B] mb-1.5">
                Password Pengembang
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder="Masukkan password pengembang..."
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
              {authLoading ? 'Memverifikasi...' : 'Buka Panel Pengembang'}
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

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6 animate-pastel-fade">
      {/* Header Toolbar */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
        <div>
          <h1 className="font-display text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0284C7]" />
            Panel Pengembang &amp; Pemilik Aplikasi
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            Kelola database toko pelanggan, antrean pengajuan Sales, harga paket, iklan, dan akun.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openPricingModal}
            className="min-h-[44px] px-4 py-2 rounded-full border border-[#FCD34D] bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs btn-pastel-spring"
            title="Atur harga Paket Toko, Paket Iklan Berbayar, dan promo diskon"
          >
            <BadgePercent className="w-4 h-4 text-[#B45309]" />
            Harga &amp; Diskon
          </button>

          <button
            type="button"
            onClick={openAppVersionModal}
            className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap btn-pastel-spring"
            title="Atur versi APK terbaru di Firebase Firestore (app_config/version_info)"
          >
            <Smartphone className="w-4 h-4 text-[#0284C7]" />
            Update APK
          </button>

          <button
            type="button"
            disabled={backupBusy}
            onClick={handleExportDevBackup}
            className="min-h-[44px] px-4 py-2 rounded-full border border-emerald-200 bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 btn-pastel-spring"
            title="Simpan cadangan seluruh data Pengembang ke file"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            Backup Data
          </button>

          <label className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap btn-pastel-spring">
            <Upload className="w-4 h-4 text-[#0284C7]" />
            Pulihkan Backup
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

          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-[#1E293B] text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            Beranda
          </button>
          <button
            type="button"
            onClick={() => {
              setDevToken(null);
              onLogoutDeveloper?.();
            }}
            className="min-h-[44px] px-5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap btn-pastel-spring"
          >
            <LogOut className="w-4 h-4" />
            Keluar Pengembang
          </button>
        </div>
      </div>

      {/* Developer Device Sync & Last Activity Banner */}
      <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] rounded-3xl border border-sky-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-[0_10px_24px_rgba(148,163,184,0.14)]">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0 shadow-2xs">
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#0369A1] flex flex-wrap items-center gap-2">
              <span>Data Pengembang Tersimpan Otomatis di Perangkat Ini</span>
              {devToken === 'offline-dev' && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  Mode Offline
                </span>
              )}
            </p>
            <p className="text-xs sm:text-sm text-[#1E293B] mt-0.5 break-words">
              <span className="font-bold">Aktivitas Terakhir:</span>{' '}
              {lastActivity?.lastActivityText || `Membuka menu ${DEV_TAB_LABELS[activeTab]}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#475569] font-mono shrink-0">
          <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
          <span>{formatDateTimeId(lastActivity?.lastUpdatedAt || lastDeviceSyncedAt)}</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white/95 p-2.5 rounded-3xl border border-sky-200 shadow-[0_12px_30px_rgba(148,163,184,0.14)]">
        <button
          type="button"
          onClick={() => handleSelectTab('pelanggan')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'pelanggan'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <Store className="w-4 h-4" />
          Pelanggan ({stores.length})
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('antrean')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'antrean'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Antrean Pengajuan</span>
          {pendingRequests.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#1E293B] text-xs font-extrabold tabular-nums">
              {pendingRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('sales')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'sales'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <Users className="w-4 h-4" />
          Akun Sales ({salesAccounts.length})
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('berlangganan')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'berlangganan'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Toko Berlangganan ({activeSubscribers.length})
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('berhenti')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'berhenti'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          Toko Berhenti ({stoppedSubscribers.length})
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('iklan')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'iklan'
              ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] text-[#1E293B] border border-sky-300 shadow-xs font-extrabold'
              : 'text-[#475569] hover:text-[#1E293B] hover:bg-[#F0F9FF]'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Iklan Berbayar
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('hapus')}
          className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
            activeTab === 'hapus'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-rose-700 hover:bg-rose-50'
          }`}
        >
          <UserX className="w-4 h-4" />
          Hapus Konsumen
        </button>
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                Database Toko Pelanggan
              </h2>
              <p className="text-sm text-[#475569]">
                Setiap toko memiliki nama toko, user ID pegawai, dan penyimpanan data yang
                sepenuhnya terpisah.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenRegister}
              className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
            >
              <Plus className="w-4 h-4" />
              Register Toko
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
                    <th className="py-3 px-4">Nama Toko</th>
                    <th className="py-3 px-4">User ID Pegawai &amp; Owner</th>
                    <th className="py-3 px-4 text-right">Produk</th>
                    <th className="py-3 px-4">Status Langganan</th>
                    <th className="py-3 px-4">Status Iklan</th>
                    <th className="py-3 px-4">Berakhir</th>
                    <th className="py-3 px-4 text-right">Pengaturan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {loadingStores ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        Memuat data toko...
                      </td>
                    </tr>
                  ) : stores.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        Belum ada toko terdaftar. Klik &ldquo;Register Toko&rdquo; untuk memulai.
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
                          <div className="font-mono text-[#1E293B]">Pegawai: {s.userId}</div>
                          <div className="font-mono text-[#0284C7] mt-0.5">
                            Owner: {s.ownerUserId || '-'}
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
                              ? 'Aktif Berlangganan'
                              : !s.isActive
                                ? 'Dinonaktifkan'
                                : 'Paket Habis'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-[#475569]">
                          {formatAdStatus(s)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#475569]">
                          {formatDateId(s.subscriptionEndAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="min-h-[36px] px-3 py-1 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0284C7]" />
                              Edit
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
                                  Nonaktifkan
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  Aktifkan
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                Antrean Pengajuan Toko dari Sales
              </h2>
              <p className="text-sm text-[#475569]">
                Setiap pendaftaran yang dikirim Sales masuk ke antrean ini dengan status belum
                aktif. Klik <strong>Accept</strong> untuk mengaktifkan akun toko ke database.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 bg-white/95 p-1.5 rounded-2xl sm:rounded-full border border-sky-200 shadow-xs max-w-full">
              {(
                [
                  { id: 'pending', label: `Menunggu (${pendingRequests.length})` },
                  { id: 'approved', label: `Aktif (${approvedRequests.length})` },
                  { id: 'rejected', label: `Ditolak (${rejectedRequests.length})` },
                  { id: 'all', label: `Semua (${storeRequests.length})` },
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
              {requestFilter === 'pending'
                ? 'Belum ada pengajuan toko baru yang menunggu persetujuan.'
                : 'Belum ada data pengajuan toko pada kategori ini.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleRequests.map((req) => {
                const subPlanLabel =
                  SUBSCRIPTION_PLANS.find((p) => p.id === req.subscriptionPlan)?.label ||
                  req.subscriptionPlan;
                const adPlanLabel = req.adPlan
                  ? AD_SUBSCRIPTION_PLANS.find((p) => p.id === req.adPlan)?.label || req.adPlan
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
                                ? 'Menunggu Persetujuan'
                                : req.status === 'approved'
                                  ? `Aktif / Disetujui${
                                      req.approvedStoreId ? ` (#${req.approvedStoreId})` : ''
                                    }`
                                  : 'Ditolak'}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-1">
                            Diajukan pada {formatDateTimeId(req.createdAt)}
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
                          <p className="font-extrabold text-[#1E293B]">Kredensial Toko</p>
                          <p className="text-[#475569]">
                            User ID Pegawai:{' '}
                            <span className="font-mono font-bold text-[#1E293B]">
                              {req.staffUserId}
                            </span>
                          </p>
                          <p className="text-[#475569]">
                            User ID Owner:{' '}
                            <span className="font-mono font-bold text-[#0284C7]">
                              {req.ownerUserId}
                            </span>
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-3 space-y-1">
                          <p className="font-extrabold text-[#1E293B]">Paket &amp; Biaya</p>
                          <p className="text-[#475569]">
                            Toko: <strong className="text-[#1E293B]">{subPlanLabel}</strong> (
                            {formatRupiah(req.subscriptionPrice)})
                          </p>
                          <p className="text-[#475569]">
                            Iklan:{' '}
                            <strong className="text-[#0284C7]">
                              {req.adMode === 'store'
                                ? `${adPlanLabel} (${formatRupiah(req.adPrice)})`
                                : req.adMode === 'developer'
                                  ? 'Iklan Pengembang'
                                  : 'Tanpa Iklan'}
                            </strong>
                          </p>
                          {req.discountType !== 'none' && req.discountValue > 0 && (
                            <p className="text-emerald-700 font-bold">
                              Tambahan Diskon:{' '}
                              {req.discountType === 'percent'
                                ? `${req.discountValue}%`
                                : formatRupiah(req.discountValue)}
                            </p>
                          )}
                          <p className="font-mono text-sm font-black text-[#0369A1] pt-0.5">
                            Total Akhir: {formatRupiah(req.finalTotalPrice)}
                          </p>
                        </div>
                      </div>

                      {(req.paymentNote || req.paymentProofUrl) && (
                        <div className="rounded-2xl bg-[#FEF9C3]/70 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-amber-950 space-y-0.5">
                            <p className="font-extrabold">Catatan Pembayaran:</p>
                            <p>{req.paymentNote || '-'}</p>
                          </div>
                          {req.paymentProofUrl && (
                            <button
                              type="button"
                              onClick={() => setProofPreviewUrl(req.paymentProofUrl)}
                              className="shrink-0 rounded-xl overflow-hidden border border-amber-300 hover:border-[#38BDF8] cursor-pointer btn-pastel-spring"
                              title="Klik untuk perbesar bukti pembayaran"
                            >
                              <img
                                src={req.paymentProofUrl}
                                alt="Bukti pembayaran"
                                className="w-20 h-16 object-contain bg-white"
                              />
                            </button>
                          )}
                        </div>
                      )}

                      {req.status === 'rejected' && req.rejectionReason && (
                        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                          <strong>Alasan Penolakan:</strong> {req.rejectionReason}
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
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={approvingReqId === req.id}
                          onClick={() => openApproveModal(req)}
                          className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border border-emerald-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 btn-pastel-spring"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          {approvingReqId === req.id
                            ? 'Mengaktifkan...'
                            : 'Accept & Aktifkan'}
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                Manajemen Akun Sales
              </h2>
              <p className="text-sm text-[#475569]">
                Buat dan kelola User ID &amp; Password tim Sales. Sales hanya dapat mengajukan
                pendaftaran toko baru dan memantau status pengajuannya sendiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateSalesForm((prev) => !prev)}
              className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
            >
              <Plus className="w-4 h-4" />
              {showCreateSalesForm ? 'Tutup Form Sales' : 'Buat Akun Sales Baru'}
            </button>
          </div>

          {showCreateSalesForm && (
            <form
              onSubmit={handleCreateSalesAccount}
              className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-pop"
            >
              <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                Buat Akun Sales Baru
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    User ID / Username Sales *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesUserId}
                    onChange={(e) => setNewSalesUserId(e.target.value)}
                    placeholder="Contoh: sales_andi"
                    autoCapitalize="none"
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Password Sales *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesPassword}
                    onChange={(e) => setNewSalesPassword(e.target.value)}
                    placeholder="Minimal 4 karakter"
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Nama Lengkap Sales *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesName}
                    onChange={(e) => setNewSalesName(e.target.value)}
                    placeholder="Contoh: Andi Pratama"
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Wilayah / Daerah Tugas *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSalesRegion}
                    onChange={(e) => setNewSalesRegion(e.target.value)}
                    placeholder="Contoh: Jakarta Selatan"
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
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creatingSales}
                  className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {creatingSales ? 'Menyimpan...' : 'Simpan Akun Sales'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#E0F2FE]/70 border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                    <th className="py-3 px-4">Nama Sales</th>
                    <th className="py-3 px-4">User ID</th>
                    <th className="py-3 px-4">Wilayah Tugas</th>
                    <th className="py-3 px-4 text-center">Toko Aktif</th>
                    <th className="py-3 px-4 text-center">Menunggu</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Pengaturan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {salesAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#475569]">
                        Belum ada akun Sales terdaftar. Klik &ldquo;Buat Akun Sales Baru&rdquo; untuk
                        menambahkan.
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
                              {acc.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetSalesTarget(acc);
                                  setResetSalesPassword('');
                                }}
                                className="min-h-[36px] px-3 py-1 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-[#0284C7]" />
                                Ganti Password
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
                                    Nonaktifkan
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    Aktifkan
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
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              Toko yang Berlangganan
            </h2>
            <p className="text-sm text-[#475569]">
              Daftar toko dengan paket aktif. Jika masa langganan habis atau dinonaktifkan, toko
              otomatis berpindah ke menu Toko Berhenti Berlangganan.
            </p>
          </div>

          {activeSubscribers.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center text-[#475569] text-sm shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              Belum ada toko yang sedang berlangganan aktif.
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
                    <h3 className="font-display text-lg font-extrabold text-[#1E293B] mt-0.5">
                      {s.name}
                    </h3>
                    <div className="mt-3 space-y-1 text-sm text-[#475569]">
                      <p>
                        Paket:{' '}
                        <span className="font-bold text-[#1E293B]">
                          {SUBSCRIPTION_PLANS.find((p) => p.id === s.subscriptionPlan)?.label ||
                            'Aktif'}
                        </span>
                      </p>
                      <p>
                        Berlaku hingga:{' '}
                        <span className="font-mono font-bold text-emerald-700">
                          {formatDateId(s.subscriptionEndAt)}
                        </span>
                      </p>
                      <p>
                        Iklan Berbayar:{' '}
                        <span className="font-bold text-[#0284C7]">{formatAdStatus(s)}</span>
                      </p>
                      <p>
                        Data Produk Tersimpan:{' '}
                        <span className="font-mono font-bold text-[#1E293B]">
                          {s.productCount} produk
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
                      Edit Nama / Password
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdConfigTarget(s)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-sky-200 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-xs font-bold text-[#0369A1] cursor-pointer btn-pastel-spring"
                    >
                      Atur Iklan Berbayar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStopSubscription(s)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer btn-pastel-spring"
                    >
                      Hentikan Paket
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
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              Toko Berhenti Berlangganan
            </h2>
            <p className="text-sm text-[#475569]">
              Toko yang paketnya habis atau dinonaktifkan otomatis muncul di sini. Seluruh data
              produk dan stok tetap utuh. Klik nama toko untuk langsung memperpanjang.
            </p>
          </div>

          {renewTarget && (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)] animate-pastel-pop">
              <div className="flex items-center justify-between border-b border-sky-100 pb-3">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                    {renewStep === 'form'
                      ? `Perpanjang Langganan · ${renewTarget.name}`
                      : renewStep === 'plan'
                        ? 'Pilih Paket Perpanjangan Langganan'
                        : renewStep === 'ads_prompt'
                          ? 'Menu Iklan Berbayar'
                          : 'Pilih Paket Iklan Toko'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Data register toko sudah terisi otomatis dari data sebelumnya. Seluruh{' '}
                    {renewTarget.productCount} produk dan update pegawai tetap utuh.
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
                        Nama Toko *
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
                        User ID Menu Pegawai Toko *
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
                        Password Pegawai Baru (Opsional)
                      </label>
                      <input
                        type="text"
                        value={renewPassword}
                        onChange={(e) => setRenewPassword(e.target.value)}
                        placeholder="Kosongkan agar pakai password lama"
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-[#F8FAFC] text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-[#E0F2FE]/55 border border-sky-200 p-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        User ID Menu Owner
                      </label>
                      <input
                        type="text"
                        value={renewOwnerUserId}
                        onChange={(e) => setRenewOwnerUserId(e.target.value)}
                        placeholder="Contoh: owner_toko"
                        className="w-full min-h-[48px] px-4 rounded-2xl border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 bg-white text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        Password Menu Owner Baru (Opsional)
                      </label>
                      <input
                        type="text"
                        value={renewOwnerPassword}
                        onChange={(e) => setRenewOwnerPassword(e.target.value)}
                        placeholder="Kosongkan agar pakai password lama"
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
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer shadow-xs btn-pastel-spring"
                    >
                      Lanjutkan Berlangganan
                    </button>
                  </div>
                </form>
              )}

              {renewStep === 'plan' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {SUBSCRIPTION_PLANS.map((plan) => (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={renewSubmitting}
                        onClick={() => handleConfirmRenewPlan(plan.id)}
                        className="text-left p-5 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] transition-all cursor-pointer flex flex-col justify-between min-h-[136px] disabled:opacity-60 shadow-xs btn-pastel-spring"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display font-extrabold text-[#1E293B] text-lg">
                            {plan.label}
                          </span>
                          <CreditCard className="w-5 h-5 text-[#0284C7]" />
                        </div>
                        <div>
                          <p className="font-mono text-2xl font-extrabold text-[#0284C7] tabular-nums">
                            {plan.priceLabel}
                          </p>
                          <p className="text-xs text-[#475569] mt-1">
                            Aktifkan kembali akun untuk {plan.months} bulan
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRenewStep('form')}
                    className="text-sm font-bold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    ← Kembali ke Data Toko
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
              Tidak ada toko yang berhenti berlangganan saat ini.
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
                      {!s.isActive ? 'Akun Dinonaktifkan' : 'Masa Paket Habis'} ·{' '}
                      {formatDateId(s.subscriptionEndAt)}
                    </p>
                    <p className="text-xs text-[#475569] mt-1">
                      Data tersimpan utuh: {s.productCount} produk
                    </p>
                  </div>

                  <span className="text-xs font-bold text-[#0284C7] pt-2 border-t border-sky-100">
                    Klik untuk Perpanjang Langganan →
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
            title="Iklan Pengembang (10 Video Maks. 60 Detik & 10 Banner Gambar)"
            subtitle="Video (16:9 suara otomatis) tampil di atas dan bawah hero beranda, sedangkan gambar banner tampil di bagian paling bawah beranda bagi toko dengan mode Iklan Pengembang."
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
              recordActivity('iklan', 'Memperbarui media Iklan Pengembang');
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
                Pengaturan Iklan Toko vs Iklan Pengembang per Toko
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                Aktifkan paket Iklan Toko (3/6/12 bulan) agar pegawai toko memiliki menu Iklan
                Berbayar sendiri, atau gunakan Iklan Pengembang.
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
                      User ID: <span className="font-mono">{s.userId}</span> · Status Iklan:{' '}
                      <strong className="text-[#0284C7]">{formatAdStatus(s)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdConfigTarget(s)}
                    className="min-h-[42px] px-4 py-2 rounded-full bg-[#E0F2FE] border border-sky-200 hover:bg-[#BAE6FD] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 btn-pastel-spring"
                  >
                    <Megaphone className="w-4 h-4 text-[#0284C7]" />
                    Pilih Paket Iklan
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
                Hapus Konsumen (Pelanggan Toko Terdaftar)
              </h2>
              <p className="text-sm text-[#475569]">
                Cari nama toko atau User ID pelanggan terdaftar. Menghapus permanen akan menghapus
                seluruh penyimpanan data toko tersebut (produk, stok, foto, video iklan, dan
                laporan).
              </p>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={deleteSearch}
                onChange={(e) => setDeleteSearch(e.target.value)}
                placeholder="Cari nama toko atau User ID..."
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
              />
            </div>

            <div className="divide-y divide-sky-100 border-t border-sky-100">
              {matchingDeleteStores.length === 0 ? (
                <p className="py-6 text-sm text-[#475569]">
                  Tidak ada pelanggan terdaftar yang cocok dengan pencarian.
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
                        User ID: {s.userId} · {s.productCount} produk tersimpan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 btn-pastel-spring"
                    >
                      <Trash2 className="w-4 h-4" />
                      Hapus Permanen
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
                  Iklan Berbayar · {adConfigTarget.name}
                </h3>
                <p className="text-xs text-[#475569]">
                  Pilih paket Iklan Toko atau alihkan ke Iklan Pengembang.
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
              <p className="text-xs font-extrabold text-[#1E293B]">1. Paket Iklan Toko (Buka di Menu Pegawai)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {AD_SUBSCRIPTION_PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    disabled={adSaving}
                    onClick={() => handleAssignAdPlan(adConfigTarget, 'store', plan.id, 'modal')}
                    className="text-left p-4 rounded-3xl border border-sky-200 hover:border-[#38BDF8] bg-white hover:bg-[#F0F9FF] cursor-pointer flex flex-col justify-between min-h-[116px] disabled:opacity-60 shadow-xs btn-pastel-spring"
                  >
                    <span className="font-display font-extrabold text-[#1E293B]">{plan.label}</span>
                    <div>
                      <p className="font-mono text-lg font-extrabold text-[#0284C7] tabular-nums">
                        {plan.priceLabel}
                      </p>
                      <p className="text-[11px] text-[#475569] mt-0.5">Aktif {plan.months} bulan</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-[#1E293B]">2. Mode Iklan Pengembang</p>
                  <p className="text-xs text-[#475569]">
                    Menampilkan 10 video promosi yang diunggah oleh Pengembang.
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
                  Pakai Iklan Pengembang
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
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-2 border-b border-sky-200">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] truncate">
                Ubah Data Toko · {editTarget.name}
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
                  Nama Toko *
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
                  User ID Pegawai Toko *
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
                  Atur Password Pegawai Baru (Opsional)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="Kosongkan jika tidak mengubah password"
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-sky-100 space-y-3">
                <p className="text-xs font-extrabold text-[#0369A1]">Akses Menu Owner</p>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    User ID Menu Owner
                  </label>
                  <input
                    type="text"
                    value={editOwnerUserId}
                    onChange={(e) => setEditOwnerUserId(e.target.value)}
                    placeholder="Contoh: owner_toko"
                    className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Atur Password Owner Baru (Opsional)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={editNewOwnerPassword}
                      onChange={(e) => setEditNewOwnerPassword(e.target.value)}
                      placeholder="Kosongkan jika tidak mengubah password"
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
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {editSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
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
                Hapus Permanen Seluruh Data Toko?
              </h3>
            </div>
            <div className="p-4 sm:p-6 space-y-4">
              <p className="text-sm text-[#475569] leading-relaxed">
                Anda akan menghapus permanen toko <strong className="text-[#1E293B]">{deleteTarget.name}</strong> (User ID:{' '}
                {deleteTarget.userId}). Semua data produk, harga, stok, foto, video iklan, riwayat
                pencarian, penilaian, dan laporan toko ini akan terhapus selamanya.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#1E293B] hover:bg-[#E0F2FE] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDeleteStore}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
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
                  <span>Pengaturan Update APK (Firebase)</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Dokumen global <code className="font-mono">app_config/version_info</code> ·
                  Versi build saat ini: v{CURRENT_APP_VERSION} (#{CURRENT_APP_VERSION_CODE})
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
                  Memuat konfigurasi versi dari Firebase...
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
                        latest_version (cth: 1.0.1)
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
                        version_code (integer, cth: 2)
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
                      apk_download_url (Link langsung .apk, cth: GitHub Releases)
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
                      release_notes (Catatan pembaruan)
                    </label>
                    <textarea
                      rows={3}
                      value={appVerNotes}
                      onChange={(e) => setAppVerNotes(e.target.value)}
                      placeholder="- Perbaikan sinkronisasi real-time&#10;- Peningkatan stabilitas printer Bluetooth"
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
                        force_update (Update Wajib)
                      </span>
                      <span className="block text-[11px] text-[#475569] mt-0.5">
                        Jika dicentang, tombol &quot;Nanti&quot; disembunyikan dan pengguna wajib
                        mengunduh versi terbaru untuk melanjutkan.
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
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={appVerLoading || appVerSaving}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {appVerSaving ? 'Menyimpan...' : 'Simpan ke Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRICING & PROMO DISCOUNTS MODAL */}
      {showPricingModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] max-h-[92dvh] overflow-y-auto animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-sky-200">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B] flex items-center gap-2">
                  <BadgePercent className="w-5 h-5 text-[#B45309] shrink-0" />
                  <span>Atur Harga Paket Toko, Iklan &amp; Diskon</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Perubahan harga langsung tersinkron ke form Pengembang maupun Dashboard Sales.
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

            <form onSubmit={handleSavePricingConfig} className="p-4 sm:p-6 space-y-5">
              {pricingError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {pricingError}
                </div>
              )}

              {/* Store Subscription Plan Prices */}
              <div className="rounded-3xl bg-[#F8FAFC] border border-sky-200 p-4 space-y-3">
                <h4 className="font-display text-sm font-extrabold text-[#1E293B]">
                  1. Harga Paket Toko Terdaftar (Rp)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['3_months', '6_months', '12_months'] as const).map((pid) => (
                    <div key={pid}>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {pid === '3_months'
                          ? 'Paket 3 Bulan'
                          : pid === '6_months'
                            ? 'Paket 6 Bulan'
                            : 'Paket 12 Bulan'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={pricingDraft.storePlans[pid]}
                        onChange={(e) =>
                          setPricingDraft((prev) => ({
                            ...prev,
                            storePlans: {
                              ...prev.storePlans,
                              [pid]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Diskon Promo Paket Toko
                    </label>
                    <select
                      value={pricingDraft.storeDiscountType}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          storeDiscountType: e.target.value as DiscountType,
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                    >
                      <option value="none">Tanpa Diskon</option>
                      <option value="percent">Diskon Persen (%)</option>
                      <option value="nominal">Potongan Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Nilai Diskon Paket Toko
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={pricingDraft.storeDiscountType === 'percent' ? 100 : 1000000000}
                      disabled={pricingDraft.storeDiscountType === 'none'}
                      value={pricingDraft.storeDiscountValue}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          storeDiscountValue: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono disabled:bg-slate-100 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Paid Ads Plan Prices */}
              <div className="rounded-3xl bg-[#E0F2FE]/45 border border-sky-200 p-4 space-y-3">
                <h4 className="font-display text-sm font-extrabold text-[#1E293B]">
                  2. Harga Paket Iklan Toko (Rp)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['3_months', '6_months', '12_months'] as const).map((pid) => (
                    <div key={pid}>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {pid === '3_months'
                          ? 'Iklan 3 Bulan'
                          : pid === '6_months'
                            ? 'Iklan 6 Bulan'
                            : 'Iklan 12 Bulan'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={pricingDraft.adPlans[pid]}
                        onChange={(e) =>
                          setPricingDraft((prev) => ({
                            ...prev,
                            adPlans: {
                              ...prev.adPlans,
                              [pid]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Diskon Promo Paket Iklan
                    </label>
                    <select
                      value={pricingDraft.adDiscountType}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          adDiscountType: e.target.value as DiscountType,
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                    >
                      <option value="none">Tanpa Diskon</option>
                      <option value="percent">Diskon Persen (%)</option>
                      <option value="nominal">Potongan Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Nilai Diskon Paket Iklan
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={pricingDraft.adDiscountType === 'percent' ? 100 : 1000000000}
                      disabled={pricingDraft.adDiscountType === 'none'}
                      value={pricingDraft.adDiscountValue}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          adDiscountValue: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono disabled:bg-slate-100 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPricingModal(false)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pricingSaving}
                  className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {pricingSaving ? 'Menyimpan...' : 'Simpan Harga & Diskon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET SALES PASSWORD MODAL */}
      {resetSalesTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-2 border-b border-sky-200">
              <h3 className="font-display text-base sm:text-lg font-extrabold truncate">
                Ganti Password Sales · {resetSalesTarget.name}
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
                User ID Sales: <strong className="font-mono text-[#1E293B]">{resetSalesTarget.userId}</strong>
              </p>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Password Baru Sales *
                </label>
                <input
                  type="text"
                  required
                  value={resetSalesPassword}
                  onChange={(e) => setResetSalesPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#BAE6FD]/50 text-sm font-mono bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetSalesTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-sm font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resettingSalesPass}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {resettingSalesPass ? 'Menyimpan...' : 'Simpan Password'}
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
                <h3 className="font-display text-base sm:text-lg font-extrabold flex items-center gap-2 text-[#1E293B]">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span className="truncate">Accept &amp; Aktifkan Toko · {approveModalTarget.storeName}</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5 truncate">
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
                  <span className="text-[#475569]">User ID Pegawai:</span>{' '}
                  <strong className="font-mono text-[#1E293B]">{approveModalTarget.staffUserId}</strong>
                </div>
                <div>
                  <span className="text-[#475569]">User ID Owner:</span>{' '}
                  <strong className="font-mono text-[#0284C7]">{approveModalTarget.ownerUserId}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Paket Langganan Toko
                  </label>
                  <select
                    value={approveSubPlan}
                    onChange={(e) => setApproveSubPlan(e.target.value as SubscriptionPlanId)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    {dynamicStorePlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.priceLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Mode Iklan Berbayar
                  </label>
                  <select
                    value={approveAdMode}
                    onChange={(e) => setApproveAdMode(e.target.value as AdOwnerType)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    <option value="store">Iklan Toko (Kelola Sendiri)</option>
                    <option value="developer">Iklan Pengembang</option>
                    <option value="none">Tanpa Paket Iklan</option>
                  </select>
                </div>
              </div>

              {approveAdMode === 'store' && (
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Durasi Paket Iklan Toko
                  </label>
                  <select
                    value={approveAdPlan}
                    onChange={(e) => setApproveAdPlan(e.target.value as SubscriptionPlanId)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    {dynamicAdPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.priceLabel})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Tambahan Diskon
                  </label>
                  <select
                    value={approveDiscountType}
                    onChange={(e) => setApproveDiscountType(e.target.value as DiscountType)}
                    className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-semibold outline-none"
                  >
                    <option value="none">Tanpa Diskon</option>
                    <option value="percent">Diskon Persen (%)</option>
                    <option value="nominal">Potongan Nominal (Rp)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Nilai Diskon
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
                  Catatan Pembayaran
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
                  Total Akhir Disetujui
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
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={Boolean(approvingReqId)}
                  className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] hover:brightness-[1.03] border border-emerald-300 text-[#1E293B] text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {approvingReqId ? 'Mengaktifkan Toko...' : 'Konfirmasi Accept & Aktifkan'}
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
                Tolak Pengajuan · {rejectModalTarget.storeName}
              </h3>
            </div>
            <form onSubmit={handleConfirmRejectRequest} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Alasan Penolakan (Ditampilkan ke Sales)
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReasonInput}
                  onChange={(e) => setRejectReasonInput(e.target.value)}
                  placeholder="Contoh: Bukti pembayaran belum sesuai atau User ID perlu diperbaiki."
                  className="w-full p-3.5 rounded-2xl border border-sky-200 focus:border-[#38BDF8] text-sm bg-[#F8FAFC] text-[#1E293B] outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-sm font-bold text-[#1E293B] cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={rejectingReq}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                >
                  {rejectingReq ? 'Memproses...' : 'Tolak Pengajuan'}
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
              alt="Bukti pembayaran"
              className="w-full max-h-[75vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </main>
  );
};
