import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Film,
  HardDrive,
  Loader2,
  Lock,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Store,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  formatRupiah,
  INDONESIA_PROVINCES,
  normalizeServiceFeeConfig,
} from '../constants/categories';
import {
  CURRENT_APP_VERSION,
  CURRENT_APP_VERSION_CODE,
} from '../config/appVersion';
import {
  exportDeveloperBackupJson,
  getDevMediaBlobsForRestore,
  importDeveloperBackupJson,
  loadDeveloperDeviceSnapshot,
  recordLocalDeveloperActivity,
  revokeDevMediaUrls,
  syncDeveloperDataToDevice,
} from '../storage/developerDeviceDb';
import { safeFetchJson, toFriendlyErrorMessage } from '../services/apiClient';
import {
  authenticateDeveloperAccount,
  clearDevSession,
  toFriendlyAuthError,
} from '../services/authService';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  deleteStoreWithSubcollectionsFromFirestore,
  fetchAppVersionInfoFromFirestore,
  fetchDeveloperAdsFromFirestore,
  listStoresFromFirestore,
  subscribeAllBillingSettlementsInFirestore,
  subscribeBusinessCategoriesInFirestore,
  subscribeMultipleStoreOrdersInFirestore,
  subscribeStoresInFirestore,
  toggleStoreActiveInFirestore,
  updateStoreAdminInFirestore,
  upsertAppVersionInfoInFirestore,
  upsertDeveloperAdInFirestore,
} from '../services/firestoreSync';
import type {
  AdBannerRecord,
  AdVideoRecord,
  BillingGroupSummary,
  BusinessCategoryRecord,
  DeveloperStateRecord,
  DeveloperStoreBackupRow,
  DevTab,
  ServiceFeeConfig,
  StoreAdminRecord,
  StorePublicInfo,
} from '../types';
import { useI18n } from '../i18n/I18nContext';
import { DEVELOPER_PORTAL_COPY } from '../i18n/dictionaries/developerPortal';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';
import { DeveloperAppInfoManager } from './DeveloperAppInfoManager';
import { DuluinLogoMark } from './MockupIcons';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { StoreRegistrationForm } from './StoreRegistrationForm';
import { VideoAdsManager } from './VideoAdsManager';
import {
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
  unsubscribeCurrentPushDevice,
} from '../services/notificationService';

interface DeveloperPortalViewProps {
  initialDevToken?: string | null;
  focusTab?: DevTab | null;
  focusStoreId?: number | null;
  onFocusConsumed?: () => void;
  isOnline?: boolean;
  onBackHome: () => void;
  onLogoutDeveloper?: () => void;
  onStoresChanged: (newlyRegisteredStore?: StorePublicInfo) => void;
  onAdsChanged?: () => void;
  onAppVersionUpdated?: () => void;
}

export const DeveloperPortalView: React.FC<DeveloperPortalViewProps> = ({
  initialDevToken = null,
  focusTab = null,
  focusStoreId = null,
  onFocusConsumed,
  isOnline = typeof navigator === 'undefined' || navigator.onLine !== false,
  onBackHome,
  onLogoutDeveloper,
  onStoresChanged,
  onAdsChanged,
  onAppVersionUpdated,
}) => {
  const { language, locale, tr } = useI18n();
  const copy = DEVELOPER_PORTAL_COPY[language] || DEVELOPER_PORTAL_COPY.en;

  const [devToken, setDevToken] = useState<string | null>(initialDevToken);
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const isMountedRef = React.useRef(true);
  const syncedTokenRef = React.useRef<string | null>(null);
  const onStoresChangedRef = React.useRef(onStoresChanged);
  const onFocusConsumedRef = React.useRef(onFocusConsumed);
  const trRef = React.useRef(tr);
  const copyRef = React.useRef(copy);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onStoresChangedRef.current = onStoresChanged;
  }, [onStoresChanged]);

  useEffect(() => {
    onFocusConsumedRef.current = onFocusConsumed;
  }, [onFocusConsumed]);

  useEffect(() => {
    trRef.current = tr;
  }, [tr]);

  useEffect(() => {
    copyRef.current = copy;
  }, [copy]);

  const [devAuthVerified, setDevAuthVerified] = useState(false);

  useEffect(() => {
    if (initialDevToken && initialDevToken !== devToken) {
      setDevAuthVerified(false);
      setDevToken(initialDevToken);
    }
  }, [initialDevToken, devToken]);

  const [activeTab, setActiveTab] = useState<DevTab>(() => focusTab || 'pelanggan');
  const [highlightedRootStoreId, setHighlightedRootStoreId] = useState<number | null>(null);
  const [stores, setStores] = useState<StoreAdminRecord[]>([]);
  const [businessCategories, setBusinessCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );
  const [loadingStores, setLoadingStores] = useState(false);
  const [lastActivity, setLastActivity] = useState<DeveloperStateRecord | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [devFilterModalOpen, setDevFilterModalOpen] = useState(false);
  const [devStorePage, setDevStorePage] = useState(1);
  const [billingSubTab, setBillingSubTab] = useState<'rekap' | 'tarif'>('rekap');
  const [billingFilterModalOpen, setBillingFilterModalOpen] = useState(false);
  const [billingPage, setBillingPage] = useState(1);
  const [categoryPage, setCategoryPage] = useState(1);
  const [systemSubTab, setSystemSubTab] = useState<'tools' | 'delete'>('tools');
  const [deletePage, setDeletePage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProvince, setFilterProvince] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCity, setFilterCity] = useState('');

  const [editTarget, setEditTarget] = useState<StoreAdminRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editProvince, setEditProvince] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBusinessCategory, setEditBusinessCategory] = useState('');
  const [editUserId, setEditUserId] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editOwnerUserId, setEditOwnerUserId] = useState('');
  const [editNewOwnerPassword, setEditNewOwnerPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [togglingStoreId, setTogglingStoreId] = useState<number | null>(null);
  const [deleteSearch, setDeleteSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StoreAdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const [showAppVersionModal, setShowAppVersionModal] = useState(false);
  const [appVerLoading, setAppVerLoading] = useState(false);
  const [appVerSaving, setAppVerSaving] = useState(false);
  const [appVerLatest, setAppVerLatest] = useState(CURRENT_APP_VERSION);
  const [appVerCode, setAppVerCode] = useState(String(CURRENT_APP_VERSION_CODE));
  const [appVerApkUrl, setAppVerApkUrl] = useState('');
  const [appVerNotes, setAppVerNotes] = useState('');
  const [appVerForce, setAppVerForce] = useState(false);
  const [appVerError, setAppVerError] = useState('');

  // Service Fee Config & Billing Monitoring state
  const [feeConfig, setFeeConfig] = useState<ServiceFeeConfig>(() => normalizeServiceFeeConfig());
  const [feeTotalInput, setFeeTotalInput] = useState('5000');
  const [feeDevShareInput, setFeeDevShareInput] = useState('3500');
  const [feeStoreShareInput, setFeeStoreShareInput] = useState('1500');
  const [feeMaxDaysInput, setFeeMaxDaysInput] = useState('30');
  const [savingFeeConfig, setSavingFeeConfig] = useState(false);
  const [billingGroups, setBillingGroups] = useState<BillingGroupSummary[]>([]);
  const [loadingBilling, setLoadingBilling] = useState(false);
  const [billingSyncNonce, setBillingSyncNonce] = useState(0);
  const [billingAccessNotice, setBillingAccessNotice] = useState<string | null>(null);
  const [settlingRootId, setSettlingRootId] = useState<number | null>(null);
  const [billingSearch, setBillingSearch] = useState('');
  const [billingCategory, setBillingCategory] = useState('');
  const [billingProvince, setBillingProvince] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingStatusFilter, setBillingStatusFilter] = useState<
    'all' | 'overdue' | 'warning' | 'pending_verification' | 'unpaid' | 'paid'
  >('all');

  const recordActivity = useCallback(
    async (tab: DevTab, activityText: string) => {
      const localState = await recordLocalDeveloperActivity(tab, activityText).catch(() => ({
        lastTab: tab,
        lastActivityText: activityText,
        lastUpdatedAt: new Date().toISOString(),
      }));
      setLastActivity(localState);

      if (devToken && devToken !== 'offline-dev' && isOnline) {
        safeFetchJson('/api/dev/activity', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({ lastTab: tab, lastActivityText: activityText }),
        }).catch(() => {});
      }
    },
    [devToken, isOnline]
  );

  const storesRef = React.useRef<StoreAdminRecord[]>(stores);
  useEffect(() => {
    storesRef.current = stores;
  }, [stores]);

  const syncDevPortal = useCallback(
    async (token: string, options?: { isInitialLoginSync?: boolean }) => {
      if (!isMountedRef.current) return;
      setLoadingStores(true);
      try {
        const localSnap = await loadDeveloperDeviceSnapshot().catch(() => null);
        const cats = await dataRepository.listBusinessCategories().catch(() => DEFAULT_BUSINESS_CATEGORIES);
        if (!isMountedRef.current) return;
        setBusinessCategories(Array.isArray(cats) && cats.length > 0 ? cats : DEFAULT_BUSINESS_CATEGORIES);

        if (token === 'offline-dev' || !isOnline) {
          let resolvedStores = Array.isArray(localSnap?.stores) ? localSnap.stores : [];
          if (isFirebaseConfigured && isOnline) {
            const fsStores = await listStoresFromFirestore().catch(() => null);
            if (Array.isArray(fsStores)) resolvedStores = fsStores;
          }
          if (!isMountedRef.current) return;
          setStores(resolvedStores);
          if (localSnap?.state) setLastActivity(localSnap.state);
          setDevAuthVerified(true);
          return;
        }

        const syncRes = await safeFetchJson<{
          stores?: StoreAdminRecord[];
          videos?: AdVideoRecord[];
          banners?: AdBannerRecord[];
          state?: DeveloperStateRecord;
          storeBackupRows?: DeveloperStoreBackupRow[];
        }>('/api/dev/sync', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!isMountedRef.current) return;

        let serverStores: StoreAdminRecord[] = [];
        let serverVideos: AdVideoRecord[] = [];
        let serverBanners: AdBannerRecord[] = [];
        let serverState: DeveloperStateRecord | undefined;
        let serverBackupRows: DeveloperStoreBackupRow[] = [];

        if (syncRes.backendAvailable) {
          if (syncRes.status === 401) {
            void unsubscribeCurrentPushDevice().catch(() => {});
            clearDevSession();
            syncedTokenRef.current = null;
            setDevAuthVerified(false);
            setDevToken(null);
            setAuthError(copyRef.current.errSessionExpired);
            return;
          }
          if (syncRes.ok && syncRes.data) {
            serverStores = Array.isArray(syncRes.data.stores) ? syncRes.data.stores : [];
            serverVideos = Array.isArray(syncRes.data.videos) ? syncRes.data.videos : [];
            serverBanners = Array.isArray(syncRes.data.banners) ? syncRes.data.banners : [];
            serverState = syncRes.data.state;
            serverBackupRows = Array.isArray(syncRes.data.storeBackupRows)
              ? syncRes.data.storeBackupRows
              : [];
          }
        }

        if (isFirebaseConfigured && isOnline) {
          const fsStores = await listStoresFromFirestore().catch(() => []);
          if (!isMountedRef.current) return;
          if (Array.isArray(fsStores) && fsStores.length > 0 && serverStores.length === 0) {
            serverStores = fsStores;
          } else if (Array.isArray(fsStores) && fsStores.length > 0) {
            const map = new Map(serverStores.map((s) => [s.id, s]));
            for (const fs of fsStores) {
              if (fs && !map.has(fs.id)) serverStores.push(fs);
            }
            serverStores.sort((a, b) => a.id - b.id);
          }

          if (serverVideos.length === 0 && serverBanners.length === 0) {
            const fsAds = await fetchDeveloperAdsFromFirestore().catch(() => ({
              videos: [] as AdVideoRecord[],
              banners: [] as AdBannerRecord[],
            }));
            if (Array.isArray(fsAds?.videos) && fsAds.videos.length > 0) serverVideos = fsAds.videos;
            if (Array.isArray(fsAds?.banners) && fsAds.banners.length > 0) serverBanners = fsAds.banners;
          } else {
            for (const v of serverVideos) void upsertDeveloperAdInFirestore('video', v).catch(() => {});
            for (const b of serverBanners) void upsertDeveloperAdInFirestore('banner', b).catch(() => {});
          }
        }

        if (serverStores.length === 0 && Array.isArray(localSnap?.stores) && localSnap.stores.length) {
          serverStores = localSnap.stores;
        }

        if (!isMountedRef.current) return;
        setDevAuthVerified(true);
        setStores(serverStores);
        if (options?.isInitialLoginSync) {
          const active = serverStores.find((s) => s && s.isRegistered && s.isActive);
          try {
            onStoresChangedRef.current?.(active);
          } catch {
            // Protect dev portal from parent callback errors
          }
        }

        const latestState: DeveloperStateRecord = serverState ||
          localSnap?.state || {
            lastTab: 'pelanggan',
            lastActivityText: copyRef.current.initialActivity,
            lastUpdatedAt: new Date().toISOString(),
          };
        setLastActivity(latestState);

        await syncDeveloperDataToDevice({
          stores: serverStores,
          storeBackupRows: serverBackupRows,
          videos: serverVideos,
          banners: serverBanners,
          state: latestState,
        }).catch(() => {});
      } catch (err: unknown) {
        if (isMountedRef.current) {
          setNotice({
            type: 'err',
            text: err instanceof Error ? trRef.current(err.message) : copyRef.current.errLoadDevData,
          });
        }
      } finally {
        if (isMountedRef.current) {
          setLoadingStores(false);
        }
      }
    },
    [isOnline]
  );

  useEffect(() => {
    if (!devToken) {
      syncedTokenRef.current = null;
      setDevAuthVerified(false);
      setBillingAccessNotice(null);
      return;
    }
    if (syncedTokenRef.current === devToken) return;
    syncedTokenRef.current = devToken;
    void syncDevPortal(devToken, { isInitialLoginSync: true });
  }, [devToken, syncDevPortal]);

  useEffect(() => {
    return () => {
      try {
        revokeDevMediaUrls();
      } catch {
        // Safe cleanup
      }
    };
  }, []);

  useEffect(() => {
    if (!devToken || !devAuthVerified) return;
    let active = true;
    const unsubs: Array<() => void> = [];

    try {
      const unsubFee = dataRepository.subscribeServiceFeeConfig(
        (cfg) => {
          if (!active || !cfg) return;
          setFeeConfig(cfg);
          setFeeTotalInput(String(cfg.totalFee ?? 5000));
          setFeeDevShareInput(String(cfg.developerShare ?? 3500));
          setFeeStoreShareInput(String(cfg.storeShare ?? 1500));
          setFeeMaxDaysInput(String(cfg.maxLateDays ?? 30));
          setBillingSyncNonce((n) => n + 1);
        },
        (_err, isPerm) => {
          if (!active) return;
          if (isPerm) {
            setBillingAccessNotice(
              'Akses sinkronisasi tarif Firestore terbatas untuk sesi ini. Konfigurasi cadangan lokal tetap aktif.'
            );
          }
        }
      );
      if (typeof unsubFee === 'function') unsubs.push(unsubFee);
    } catch {
      // Safe fallback
    }

    if (isFirebaseConfigured) {
      try {
        const unsubStores = subscribeStoresInFirestore((nextStores) => {
          if (!active) return;
          setStores(Array.isArray(nextStores) ? nextStores : []);
        });
        if (typeof unsubStores === 'function') unsubs.push(unsubStores);
      } catch {
        // Safe fallback
      }
      try {
        const unsubCats = subscribeBusinessCategoriesInFirestore((nextCats) => {
          if (!active) return;
          if (Array.isArray(nextCats) && nextCats.length > 0) {
            setBusinessCategories(nextCats);
          }
        });
        if (typeof unsubCats === 'function') unsubs.push(unsubCats);
      } catch {
        // Safe fallback
      }
      try {
        const unsubSettlements = subscribeAllBillingSettlementsInFirestore(
          () => {
            if (!active) return;
            setBillingAccessNotice(null);
            setBillingSyncNonce((n) => n + 1);
          },
          (_err, isPerm) => {
            if (!active) return;
            setBillingAccessNotice(
              isPerm
                ? 'Akses realtime koleksi billing_settlements dibatasi oleh aturan Firestore (Missing or insufficient permissions). Rekap tagihan tetap ditampilkan secara aman menggunakan data pesanan dan cache yang tersedia.'
                : 'Sinkronisasi realtime billing_settlements sedang mengalami gangguan jaringan. Data tagihan tetap ditampilkan secara aman.'
            );
          }
        );
        if (typeof unsubSettlements === 'function') unsubs.push(unsubSettlements);
      } catch {
        if (active) {
          setBillingAccessNotice(
            'Listener billing_settlements tidak dapat dimulai. Rekap tagihan ditampilkan dalam mode aman.'
          );
        }
      }
    }

    return () => {
      active = false;
      for (const unsub of unsubs) {
        try {
          unsub();
        } catch {
          // Ignore double-unsubscribe errors
        }
      }
    };
  }, [devToken, devAuthVerified]);

  const allStoreIdsKey = useMemo(
    () =>
      (Array.isArray(stores) ? stores : [])
        .map((s) => s?.id)
        .filter((id): id is number => Number.isInteger(id) && id > 0)
        .join(','),
    [stores]
  );

  useEffect(() => {
    if (!devToken || !devAuthVerified || !isFirebaseConfigured || !allStoreIdsKey) return;
    let active = true;
    const ids = allStoreIdsKey
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length === 0) return;

    let unsubOrders: (() => void) | null | undefined;
    try {
      unsubOrders = subscribeMultipleStoreOrdersInFirestore(
        ids,
        () => {
          if (!active) return;
          setBillingSyncNonce((n) => n + 1);
        },
        (_err, isPerm) => {
          if (!active || !isPerm) return;
          setBillingAccessNotice(
            'Sebagian akses realtime pesanan toko dibatasi aturan Firestore. Gunakan tombol sinkronisasi untuk memuat ulang rekap.'
          );
        }
      );
    } catch {
      // Safe fallback
    }
    return () => {
      active = false;
      try {
        unsubOrders?.();
      } catch {
        // Safe cleanup
      }
    };
  }, [devToken, devAuthVerified, allStoreIdsKey]);

  const refreshDevBillingRecap = useCallback(async () => {
    if (!devToken || !devAuthVerified || !isMountedRef.current) return;
    setLoadingBilling(true);
    try {
      const currentStores = Array.isArray(storesRef.current) ? storesRef.current : [];
      const res = await dataRepository.fetchDevBillingRecap(devToken, currentStores);
      if (!isMountedRef.current) return;
      if (res?.config) setFeeConfig(res.config);
      setBillingGroups(Array.isArray(res?.groups) ? res.groups : []);
      if (res?.billingPermissionDenied) {
        setBillingAccessNotice(
          'Akses koleksi billing_settlements dibatasi oleh aturan Firestore (Missing or insufficient permissions). Rekap tagihan tetap ditampilkan secara aman.'
        );
      }
    } catch {
      if (isMountedRef.current) {
        setBillingAccessNotice(
          'Gagal memuat pembaruan tagihan dari server. Data terakhir yang tersedia tetap ditampilkan.'
        );
      }
    } finally {
      if (isMountedRef.current) {
        setLoadingBilling(false);
      }
    }
  }, [devToken, devAuthVerified]);

  useEffect(() => {
    if (devToken && devAuthVerified) {
      void refreshDevBillingRecap();
    }
  }, [devToken, devAuthVerified, allStoreIdsKey, refreshDevBillingRecap, billingSyncNonce]);

  const knownBillingSignalsRef = React.useRef<Map<number, string>>(new Map());
  const billingAlertsHydratedRef = React.useRef(false);

  useEffect(() => {
    if (!devToken) {
      knownBillingSignalsRef.current.clear();
      billingAlertsHydratedRef.current = false;
      return;
    }
    if (!Array.isArray(billingGroups) || billingGroups.length === 0) return;

    const map = knownBillingSignalsRef.current;
    if (!billingAlertsHydratedRef.current) {
      for (const g of billingGroups) {
        if (!g?.mainStore) continue;
        map.set(
          g.rootStoreId,
          `${g.settlementStatus}:${g.settlement?.confirmedAt || ''}:${g.dueStatus}`
        );
      }
      billingAlertsHydratedRef.current = true;
      return;
    }

    for (const g of billingGroups) {
      if (!g?.mainStore) continue;
      const sig = `${g.settlementStatus}:${g.settlement?.confirmedAt || ''}:${g.dueStatus}`;
      const prevSig = map.get(g.rootStoreId);
      if (prevSig === sig) continue;
      map.set(g.rootStoreId, sig);

      const prevParts = prevSig ? prevSig.split(':') : ['', '', ''];
      if (
        g.settlementStatus === 'pending_verification' &&
        (prevParts[0] !== 'pending_verification' ||
          prevParts[1] !== (g.settlement?.confirmedAt || ''))
      ) {
        void triggerSystemNotification({
          dedupeKey: `dev-billing-pay-${g.rootStoreId}-${g.settlement?.confirmedAt || Date.now()}`,
          title: copyRef.current.notifPayTitle(g.mainStore.name || '-'),
          body: copyRef.current.notifPayBody(g.totalTransactions || 0, formatRupiah(g.totalDeveloperShare || 0)),
          tag: `duluin-dev-billing-pay-${g.rootStoreId}-${g.settlement?.confirmedAt || ''}`,
          data: {
            targetRole: 'developer',
            tab: 'tagihan',
            storeId: g.rootStoreId,
          },
        }).catch(() => {});
      } else if (g.dueStatus === 'overdue' && prevParts[2] !== 'overdue' && g.totalTransactions > 0) {
        const todayStamp = new Date().toISOString().slice(0, 10);
        void triggerSystemNotification({
          dedupeKey: `dev-overdue-${g.rootStoreId}-${todayStamp}`,
          title: copyRef.current.notifOverdueTitle(g.mainStore.name || '-'),
          body: copyRef.current.notifOverdueBody(g.maxLateDays || 30, formatRupiah(g.totalDeveloperShare || 0)),
          tag: `duluin-dev-overdue-${g.rootStoreId}-${todayStamp}`,
          data: {
            targetRole: 'developer',
            tab: 'tagihan',
            storeId: g.rootStoreId,
          },
        }).catch(() => {});
      }
    }
  }, [billingGroups, devToken]);

  useEffect(() => {
    if (!devToken) return;
    if (!focusTab && !focusStoreId) return;
    if (focusTab) {
      setActiveTab(focusTab);
    }
    if (focusStoreId) {
      setHighlightedRootStoreId(focusStoreId);
    }
    onFocusConsumedRef.current?.();
  }, [devToken, focusTab, focusStoreId]);

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanPass = devPasswordInput.trim();
    if (!cleanPass) {
      setAuthError(copy.errPassRequired);
      return;
    }
    setAuthLoading(true);
    try {
      const result = await authenticateDeveloperAccount(cleanPass, isOnline, '/api/dev/login');
      setDevToken(result.token);
      setDevAuthVerified(true);
      setDevPasswordInput('');
      void syncPushSubscriptionWithServer({ role: 'developer', token: result.token });
    } catch (err: unknown) {
      setAuthError(tr(toFriendlyAuthError(err, copy.errPassWrong)));
    } finally {
      setAuthLoading(false);
    }
  };

  const safeStores = useMemo(() => (Array.isArray(stores) ? stores.filter(Boolean) : []), [stores]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const prov = filterProvince.trim().toLowerCase();
    const cat = filterCategory.trim().toLowerCase();
    const cityQ = filterCity.trim().toLowerCase();

    return safeStores.filter((s) => {
      if (prov && (s.province || '').trim().toLowerCase() !== prov) return false;
      if (cat && (s.businessCategory || '').trim().toLowerCase() !== cat) return false;
      if (cityQ && !(s.city || '').trim().toLowerCase().includes(cityQ)) return false;
      if (q) {
        const hay = `${s.name || ''} ${s.ownerName || ''} ${s.userId || ''} ${s.ownerUserId || ''} ${s.city || ''} ${s.province || ''} ${s.businessCategory || ''} ${s.id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safeStores, searchQuery, filterProvince, filterCategory, filterCity]);

  useEffect(() => {
    setDevStorePage(1);
  }, [searchQuery, filterProvince, filterCategory, filterCity]);

  useEffect(() => {
    setBillingPage(1);
  }, [billingSearch, billingCategory, billingProvince, billingCity, billingStatusFilter]);

  useEffect(() => {
    setDeletePage(1);
  }, [deleteSearch]);

  const deleteFilteredStores = useMemo(() => {
    const q = deleteSearch.trim().toLowerCase();
    if (!q) return safeStores;
    return safeStores.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.userId || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        String(s.id || '').includes(q)
    );
  }, [safeStores, deleteSearch]);

  const billingAvailableCities = useMemo(() => {
    const set = new Set<string>();
    const provFilter = billingProvince.trim().toLowerCase();
    for (const st of safeStores) {
      if (provFilter && (st.province || '').trim().toLowerCase() !== provFilter) continue;
      if (st.city && st.city.trim()) set.add(st.city.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, language));
  }, [language, safeStores, billingProvince]);

  const filteredBillingGroups = useMemo(() => {
    const q = billingSearch.trim().toLowerCase();
    const cat = billingCategory.trim().toLowerCase();
    const prov = billingProvince.trim().toLowerCase();
    const city = billingCity.trim().toLowerCase();

    return (Array.isArray(billingGroups) ? billingGroups : []).filter((g) => {
      if (!g || !g.mainStore) return false;
      const main = g.mainStore;
      const branches = Array.isArray(g.branches) ? g.branches : [];
      const matchesCat =
        !cat ||
        (main.businessCategory || '').trim().toLowerCase() === cat ||
        branches.some((b) => (b?.businessCategory || '').trim().toLowerCase() === cat);
      if (!matchesCat) return false;

      const matchesProv =
        !prov ||
        (main.province || '').trim().toLowerCase() === prov ||
        branches.some((b) => (b?.province || '').trim().toLowerCase() === prov);
      if (!matchesProv) return false;

      const matchesCity =
        !city ||
        (main.city || '').trim().toLowerCase() === city ||
        branches.some((b) => (b?.city || '').trim().toLowerCase() === city);
      if (!matchesCity) return false;

      if (q) {
        const hay = `${main.name || ''} ${main.ownerName || ''} ${main.userId || ''} ${main.city || ''} ${branches
          .map((b) => `${b?.storeName || ''} ${b?.city || ''}`)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (billingStatusFilter === 'overdue') return g.dueStatus === 'overdue';
      if (billingStatusFilter === 'warning') return g.dueStatus === 'warning';
      if (billingStatusFilter === 'pending_verification')
        return g.settlementStatus === 'pending_verification';
      if (billingStatusFilter === 'unpaid') return g.totalTransactions > 0;
      if (billingStatusFilter === 'paid') return g.totalTransactions === 0;
      return true;
    });
  }, [
    billingGroups,
    billingSearch,
    billingCategory,
    billingProvince,
    billingCity,
    billingStatusFilter,
  ]);

  const billingAggregateKpis = useMemo(() => {
    return filteredBillingGroups.reduce(
      (acc, g) => {
        acc.totalTransactions += g.totalTransactions;
        acc.cashCount += g.cashCount;
        acc.bankCount += g.bankCount;
        acc.ewalletCount += g.ewalletCount;
        acc.totalServiceFee += g.totalServiceFee;
        acc.totalDeveloperShare += g.totalDeveloperShare;
        acc.totalStoreShare += g.totalStoreShare;
        if (g.dueStatus === 'overdue') acc.overdueCount += 1;
        if (g.dueStatus === 'warning') acc.warningCount += 1;
        if (g.settlementStatus === 'pending_verification') acc.pendingCount += 1;
        return acc;
      },
      {
        totalTransactions: 0,
        cashCount: 0,
        bankCount: 0,
        ewalletCount: 0,
        totalServiceFee: 0,
        totalDeveloperShare: 0,
        totalStoreShare: 0,
        overdueCount: 0,
        warningCount: 0,
        pendingCount: 0,
      }
    );
  }, [filteredBillingGroups]);

  const billingAttentionCount = useMemo(
    () =>
      billingGroups.filter(
        (g) =>
          g.settlementStatus === 'pending_verification' ||
          g.dueStatus === 'overdue' ||
          g.dueStatus === 'warning'
      ).length,
    [billingGroups]
  );

  const handleSaveServiceFeeConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devToken) return;
    const totalFee = Math.max(0, Math.round(Number(feeTotalInput) || 0));
    const developerShare = Math.max(0, Math.round(Number(feeDevShareInput) || 0));
    const storeShare = Math.max(0, Math.round(Number(feeStoreShareInput) || 0));
    const maxLateDays = Math.max(1, Math.min(365, Math.round(Number(feeMaxDaysInput) || 30)));

    if (developerShare + storeShare !== totalFee) {
      setNotice({
        type: 'err',
        text: copy.errFeeSumMismatch(
          formatRupiah(developerShare),
          formatRupiah(storeShare),
          formatRupiah(totalFee)
        ),
      });
      return;
    }

    setSavingFeeConfig(true);
    setNotice(null);
    try {
      const saved = await dataRepository.saveServiceFeeConfig(devToken, {
        totalFee,
        developerShare,
        storeShare,
        maxLateDays,
      });
      setFeeConfig(saved);
      setNotice({
        type: 'ok',
        text: copy.okFeeSaved(
          formatRupiah(saved.totalFee),
          formatRupiah(saved.developerShare),
          formatRupiah(saved.storeShare),
          saved.maxLateDays
        ),
      });
      await recordActivity('tagihan', `Memperbarui tarif biaya layanan ${formatRupiah(saved.totalFee)}`);
      setBillingSyncNonce((n) => n + 1);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errFeeSave)),
      });
    } finally {
      setSavingFeeConfig(false);
    }
  };

  const handleVerifyDevSettlement = async (
    group: BillingGroupSummary,
    action: 'mark_paid' | 'reopen'
  ) => {
    if (!devToken) return;
    setSettlingRootId(group.rootStoreId);
    setNotice(null);
    try {
      await dataRepository.verifyDevBillingSettlement(
        group.rootStoreId,
        group.mainStore.id,
        devToken,
        action,
        {
          totalTransactions: group.totalTransactions,
          totalServiceFee: group.totalServiceFee,
          totalDeveloperShare: group.totalDeveloperShare,
          totalStoreShare: group.totalStoreShare,
          ownerNote: group.settlement?.ownerNote || '',
          confirmedAt: group.settlement?.confirmedAt || null,
          settledUntilAt: group.settlement?.settledUntilAt || '',
        }
      );
      setNotice({
        type: 'ok',
        text:
          action === 'mark_paid'
            ? copy.okSettledPaid(group.mainStore.name)
            : copy.okSettledReopen(group.mainStore.name),
      });
      await recordActivity(
        'tagihan',
        `${action === 'mark_paid' ? 'Melunasi' : 'Membuka ulang'} tagihan ${group.mainStore.name}`
      );
      setBillingSyncNonce((n) => n + 1);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errSettledUpdate)),
      });
    } finally {
      setSettlingRootId(null);
    }
  };

  const handleToggleStoreActive = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    const nextActive = !store.isActive;
    setTogglingStoreId(store.id);
    setNotice(null);
    try {
      let updated: StoreAdminRecord | null = null;
      if (isFirebaseConfigured && isOnline) {
        updated = await toggleStoreActiveInFirestore(
          store.id,
          nextActive,
          nextActive ? '' : 'Dinonaktifkan sementara oleh Pengembang'
        );
      }
      if (devToken !== 'offline-dev' && isOnline) {
        const apiRes = await safeFetchJson<{ store?: StoreAdminRecord }>(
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
        if (!updated && apiRes.ok && apiRes.data?.store) updated = apiRes.data.store;
      }

      setStores((prev) =>
        prev.map((item) =>
          item.id === store.id
            ? {
                ...(updated || item),
                isActive: nextActive,
                isSubscriptionValid: nextActive,
                blockReason: nextActive ? '' : 'Dinonaktifkan sementara oleh Pengembang',
              }
            : item
        )
      );
      setNotice({
        type: 'ok',
        text: nextActive
          ? copy.okStoreActivated(store.name)
          : copy.okStoreDeactivated(store.name),
      });
      await recordActivity('pelanggan', `${nextActive ? 'Mengaktifkan' : 'Menonaktifkan'} toko ${store.name}`);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errToggleStore)) });
    } finally {
      setTogglingStoreId(null);
    }
  };

  const openEditStore = (store: StoreAdminRecord) => {
    setEditTarget(store);
    setEditName(store.name);
    setEditOwnerName(store.ownerName || '');
    setEditAddress(store.address || '');
    setEditProvince(store.province || '');
    setEditCity(store.city || '');
    setEditBusinessCategory(store.businessCategory || '');
    setEditUserId(store.userId);
    setEditNewPassword('');
    setEditOwnerUserId(store.ownerUserId || store.userId);
    setEditNewOwnerPassword('');
  };

  const handleSaveEditStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !devToken) return;
    setEditSaving(true);
    setNotice(null);
    try {
      let updated: StoreAdminRecord | null = null;
      if (isFirebaseConfigured && isOnline) {
        updated = await updateStoreAdminInFirestore(editTarget.id, {
          name: editName,
          ownerName: editOwnerName,
          address: editAddress,
          province: editProvince,
          city: editCity,
          businessCategory: editBusinessCategory,
          userId: editUserId,
          ownerUserId: editOwnerUserId,
          staffPassword: editNewPassword || undefined,
          ownerPassword: editNewOwnerPassword || undefined,
        });
      }
      if (devToken !== 'offline-dev' && isOnline) {
        const res = await safeFetchJson<{ store?: StoreAdminRecord }>(
          `/api/dev/stores/${editTarget.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${devToken}`,
            },
            body: JSON.stringify({
              name: editName,
              ownerName: editOwnerName,
              address: editAddress,
              province: editProvince,
              city: editCity,
              businessCategory: editBusinessCategory,
              userId: editUserId,
              ownerUserId: editOwnerUserId,
              newPassword: editNewPassword || undefined,
              newOwnerPassword: editNewOwnerPassword || undefined,
            }),
          }
        );
        if (!updated && res.ok && res.data?.store) updated = res.data.store;
      }

      if (updated) {
        setStores((prev) => prev.map((s) => (s.id === editTarget.id ? updated! : s)));
      }
      setEditTarget(null);
      setNotice({ type: 'ok', text: copy.okStoreUpdated(editName) });
      await recordActivity('pelanggan', `Mengedit data toko ${editName}`);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errUpdateStore)) });
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDeleteStore = async () => {
    if (!deleteTarget || !devToken) return;
    setDeleting(true);
    setNotice(null);
    try {
      if (isFirebaseConfigured && isOnline) {
        await deleteStoreWithSubcollectionsFromFirestore(deleteTarget.id);
      }
      if (devToken !== 'offline-dev' && isOnline) {
        await fetch(`/api/dev/stores/${deleteTarget.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${devToken}` },
        }).catch(() => {});
      }
      setStores((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setNotice({ type: 'ok', text: copy.okStoreDeleted(deleteTarget.name) });
      await recordActivity('hapus', `Menghapus toko ${deleteTarget.name}`);
      setDeleteTarget(null);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errDeleteStore)) });
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devToken || newCategoryName.trim().length < 2) return;
    setAddingCategory(true);
    setNotice(null);
    try {
      const created = await dataRepository.createBusinessCategory(devToken, newCategoryName);
      setBusinessCategories((prev) =>
        [...prev.filter((c) => c.id !== created.id), created].sort((a, b) =>
          a.name.localeCompare(b.name, language)
        )
      );
      setNewCategoryName('');
      setNotice({ type: 'ok', text: copy.okCatAdded(created.name) });
      await recordActivity('kategori', `Menambah kategori usaha ${created.name}`);
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errCatAdd)) });
    } finally {
      setAddingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: BusinessCategoryRecord) => {
    if (!devToken) return;
    setDeletingCategoryId(cat.id);
    setNotice(null);
    try {
      await dataRepository.deleteBusinessCategory(devToken, cat.id);
      setBusinessCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setNotice({ type: 'ok', text: copy.okCatDeleted(cat.name) });
      await recordActivity('kategori', `Menghapus kategori usaha ${cat.name}`);
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errCatDelete)) });
    } finally {
      setDeletingCategoryId(null);
    }
  };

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
      setAppVerError(tr(toFriendlyErrorMessage(err, copy.errApkLoad)));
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
        text: copy.okApkSaved(saved.latest_version, saved.version_code),
      });
      await recordActivity('hapus', `Memperbarui versi APK v${saved.latest_version}`);
      onAppVersionUpdated?.();
    } catch (err: unknown) {
      setAppVerError(tr(toFriendlyErrorMessage(err, copy.errApkSave)));
    } finally {
      setAppVerSaving(false);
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
      link.href = url;
      link.download = `backup-pengembang-duluin-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice({ type: 'ok', text: copy.okBackupExported });
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errBackupExport)) });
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
      if (devToken && devToken !== 'offline-dev' && isOnline) {
        await fetch('/api/dev/restore-snapshot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({ storeBackupRows: imported.backupRows, state: imported.state }),
        }).catch(() => {});

        const localBlobs = await getDevMediaBlobsForRestore();
        for (const vid of localBlobs.videos) {
          await fetch(`/api/dev/ads/upload/${vid.slotNumber}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${devToken}`,
              'Content-Type': vid.mimeType || 'video/mp4',
              'X-Duration-Seconds': String(vid.durationSeconds || 10),
              'X-Brand-Name': encodeURIComponent(vid.brandName || ''),
              'X-Brand-Key': vid.brandKey || '',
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
              'X-Brand-Name': encodeURIComponent(ban.brandName || ''),
              'X-Brand-Key': ban.brandKey || '',
            },
            body: ban.blob,
          }).catch(() => {});
        }
      }
      if (devToken) await syncDevPortal(devToken, { isInitialLoginSync: true });
      onStoresChanged();
      onAdsChanged?.();
      setNotice({
        type: 'ok',
        text: copy.okBackupRestored(imported.storesCount, imported.mediaCount),
      });
    } catch (err: unknown) {
      setNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errBackupRestore)) });
    } finally {
      setBackupBusy(false);
    }
  };

  if (!devToken) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 pt-8 pb-28">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0369A1] hover:text-[#1E293B] mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{copy.backBtn}</span>
        </button>

        <section className="rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center gap-3.5">
            <DuluinLogoMark className="w-12 h-12 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
                {copy.portalTitle}
              </h1>
              <p className="text-xs text-[#475569]">
                {copy.gateSubtitle}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {authError}
            </div>
          )}

          <form onSubmit={handleDevLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.gatePassLabel}
              </label>
              <div className="relative">
                <input
                  type={showDevPass ? 'text' : 'password'}
                  required
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder={copy.gatePassPlaceholder}
                  className="w-full min-h-[46px] px-4 py-2.5 pr-11 rounded-2xl border border-sky-200 text-sm text-[#1E293B]"
                />
                <button
                  type="button"
                  onClick={() => setShowDevPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                >
                  {showDevPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="btn-pastel-spring w-full min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              <span>{authLoading ? copy.verifying : copy.signInDev}</span>
            </button>
          </form>
        </section>
      </main>
    );
  }

  const activeCount = safeStores.filter((s) => s.isActive).length;
  const totalProducts = safeStores.reduce((sum, s) => sum + (s.productCount || 0), 0);

  const DEV_STORES_PER_PAGE = 3;
  const devStoreTotalPages = Math.max(1, Math.ceil(filteredStores.length / DEV_STORES_PER_PAGE));
  const safeDevStorePage = Math.min(devStorePage, devStoreTotalPages);
  const paginatedStores = filteredStores.slice(
    (safeDevStorePage - 1) * DEV_STORES_PER_PAGE,
    safeDevStorePage * DEV_STORES_PER_PAGE
  );
  const activeStoreFilterCount = [filterProvince, filterCity, filterCategory].filter(Boolean).length;

  const BILLING_PER_PAGE = 2;
  const billingTotalPages = Math.max(1, Math.ceil(filteredBillingGroups.length / BILLING_PER_PAGE));
  const safeBillingPage = Math.min(billingPage, billingTotalPages);
  const paginatedBillingGroups = filteredBillingGroups.slice(
    (safeBillingPage - 1) * BILLING_PER_PAGE,
    safeBillingPage * BILLING_PER_PAGE
  );
  const activeBillingFilterCount = [
    billingCategory,
    billingProvince,
    billingCity,
    billingStatusFilter !== 'all' ? billingStatusFilter : '',
  ].filter(Boolean).length;

  const CATEGORIES_PER_PAGE = 6;
  const safeCategories = Array.isArray(businessCategories) ? businessCategories : DEFAULT_BUSINESS_CATEGORIES;
  const catTotalPages = Math.max(1, Math.ceil(safeCategories.length / CATEGORIES_PER_PAGE));
  const safeCatPage = Math.min(categoryPage, catTotalPages);
  const paginatedCategories = safeCategories.slice(
    (safeCatPage - 1) * CATEGORIES_PER_PAGE,
    safeCatPage * CATEGORIES_PER_PAGE
  );

  const DELETE_PER_PAGE = 4;
  const deleteTotalPages = Math.max(1, Math.ceil(deleteFilteredStores.length / DELETE_PER_PAGE));
  const safeDeletePage = Math.min(deletePage, deleteTotalPages);
  const paginatedDeleteStores = deleteFilteredStores.slice(
    (safeDeletePage - 1) * DELETE_PER_PAGE,
    safeDeletePage * DELETE_PER_PAGE
  );

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-6 sm:pb-10 space-y-2.5 sm:space-y-3.5 overflow-x-clip">
      <section className="rounded-2xl bg-white/95 border border-sky-200 p-3 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <DuluinLogoMark className="w-9 h-9 sm:w-10 sm:h-10 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-lg font-extrabold text-[#1E293B] truncate">
                {copy.portalTitle}
              </h1>
              <p className="text-[11px] text-[#475569] truncate">
                {lastActivity?.lastActivityText ? tr(lastActivity.lastActivityText) : copy.defaultActivity}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => devToken && syncDevPortal(devToken)}
              disabled={loadingStores}
              aria-label={copy.syncBtn}
              className="min-h-[34px] px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[11px] sm:text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStores ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{copy.syncBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void unsubscribeCurrentPushDevice();
                clearDevSession();
                setDevAuthVerified(false);
                setBillingAccessNotice(null);
                setDevToken(null);
                if (onLogoutDeveloper) {
                  onLogoutDeveloper();
                } else {
                  onBackHome();
                }
              }}
              className="min-h-[34px] px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{copy.logoutBtn}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-2.5 border-t border-sky-100">
          <div className="min-w-0 rounded-xl bg-[#F8FAFC] border border-sky-100 px-2 sm:px-2.5 py-1.5 flex items-baseline justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-[#475569] truncate">{copy.kpiTotalStores}</span>
            <span className="font-display text-sm sm:text-lg font-black text-[#1E293B] tabular-nums shrink-0">{safeStores.length}</span>
          </div>
          <div className="min-w-0 rounded-xl bg-[#ECFDF5] border border-emerald-100 px-2 sm:px-2.5 py-1.5 flex items-baseline justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-emerald-800 truncate">{copy.kpiActiveStores}</span>
            <span className="font-display text-sm sm:text-lg font-black text-[#059669] tabular-nums shrink-0">{activeCount}</span>
          </div>
          <div className="min-w-0 rounded-xl bg-[#F0F9FF] border border-sky-100 px-2 sm:px-2.5 py-1.5 flex items-baseline justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-[#0369A1] truncate">{copy.kpiTotalSkus}</span>
            <span className="font-display text-sm sm:text-lg font-black text-[#0284C7] tabular-nums shrink-0">{totalProducts}</span>
          </div>
        </div>
      </section>

      <NotificationPermissionBanner role="developer" token={devToken} compact />

      <section className="flex overflow-x-auto gap-1.5 pb-0.5 lg:grid lg:grid-cols-6">
        <button
          type="button"
          onClick={() => setActiveTab('pelanggan')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'pelanggan'
              ? 'bg-[#E0F2FE] border-sky-400 text-[#0369A1] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
          }`}
        >
          <Store className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.pelanggan}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tagihan')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'tagihan'
              ? 'bg-[#FFFDF5] border-amber-400 text-[#92400E] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-amber-50/50'
          }`}
        >
          <Wallet className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.tagihan}</span>
          {billingAttentionCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none">
              {billingAttentionCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kategori')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'kategori'
              ? 'bg-[#ECFDF5] border-emerald-400 text-[#047857] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-emerald-50/50'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.kategori}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('iklan')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'iklan'
              ? 'bg-[#FFFBEB] border-amber-400 text-[#92400E] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-amber-50/50'
          }`}
        >
          <Film className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.iklan}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'info'
              ? 'bg-[#EEF2FF] border-indigo-400 text-indigo-800 shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-indigo-50/60'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.info}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('hapus')}
          className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 py-1.5 rounded-xl border font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'hapus'
              ? 'bg-[#F0F9FF] border-sky-400 text-[#0369A1] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.tabs.hapus}</span>
        </button>
      </section>

      {notice && (
        <div
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-full hover:bg-white/70 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'pelanggan' && (
        <section className="space-y-2.5">
          <div className="rounded-2xl bg-white border border-sky-200 p-3 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] truncate">
                {copy.registeredStoresTitle(filteredStores.length)}
              </h2>
              <button
                type="button"
                onClick={() => setShowRegisterForm(true)}
                className="btn-pastel-spring shrink-0 min-h-[34px] px-3 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{copy.registerNewStoreBtn}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchStoresPlaceholder}
                  className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl border border-sky-200 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setDevFilterModalOpen(true)}
                className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  activeStoreFilterCount > 0
                    ? 'bg-[#E0F2FE] border-sky-400 text-[#0369A1]'
                    : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filter</span>
                {activeStoreFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#0284C7] text-white text-[10px] font-extrabold leading-none">
                    {activeStoreFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {filteredStores.length === 0 ? (
            <div className="rounded-2xl bg-white border border-sky-200 p-6 text-center text-xs sm:text-sm text-[#64748B]">
              {copy.noStoresMatch}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {paginatedStores.map((store) => (
                  <article
                    key={store.id}
                    className="rounded-2xl bg-white border border-sky-200 p-3 shadow-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                            {copy.idBadge(store.id)}
                          </span>
                          <h3 className="font-display text-sm font-extrabold text-[#1E293B] truncate">
                            {store.name}
                          </h3>
                          {store.isBranch && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              {copy.branchBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#475569] truncate">
                          <strong>
                            {store.businessCategory
                              ? localizeBusinessCategoryName(store.businessCategory, language)
                              : '-'}
                          </strong>{' '}
                          · {copy.productsLabel} <strong>{store.productCount || 0}</strong>
                          {(store.city || store.province) && (
                            <> · {[store.city, store.province].filter(Boolean).join(', ')}</>
                          )}
                        </p>
                        <p className="text-[10px] text-[#64748B] truncate">
                          {copy.ownerShort} <strong>{store.ownerName || '-'}</strong> ·{' '}
                          <span className="font-mono">{store.userId}</span>
                        </p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          store.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {store.isActive ? copy.statusActive : copy.statusInactive}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-sky-100">
                      <button
                        type="button"
                        disabled={togglingStoreId === store.id}
                        onClick={() => handleToggleStoreActive(store)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          store.isActive
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {store.isActive ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>{copy.deactivateBtn}</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>{copy.activateBtn}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditStore(store)}
                        className="min-h-[32px] px-2.5 py-1 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{copy.editBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(store)}
                        className="min-h-[32px] px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{copy.deleteBtn}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {devStoreTotalPages > 1 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-sky-200 px-3 py-1.5">
                  <button
                    type="button"
                    disabled={safeDevStorePage <= 1}
                    onClick={() => setDevStorePage((p) => Math.max(1, p - 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="text-xs font-bold text-[#475569] tabular-nums">
                    Hal {safeDevStorePage} / {devStoreTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeDevStorePage >= devStoreTotalPages}
                    onClick={() => setDevStorePage((p) => Math.min(devStoreTotalPages, p + 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {showRegisterForm && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
              role="dialog"
              aria-modal="true"
              onClick={() => setShowRegisterForm(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto border border-sky-200 p-4 sm:p-5 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-sky-100">
                  <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                    {copy.registerNewStoreBtn}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowRegisterForm(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <StoreRegistrationForm
                  isOnline={isOnline}
                  onSuccess={async (store) => {
                    setShowRegisterForm(false);
                    setNotice({ type: 'ok', text: copy.okStoreRegistered(store.name) });
                    if (devToken) await syncDevPortal(devToken);
                    onStoresChanged(store);
                  }}
                  onCancel={() => setShowRegisterForm(false)}
                />
              </div>
            </div>
          )}

          {devFilterModalOpen && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
              role="dialog"
              aria-modal="true"
              onClick={() => setDevFilterModalOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-3xl max-w-md w-full border border-sky-200 p-4 sm:p-5 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                    Filter Daftar Toko
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDevFilterModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2.5">
                  <select
                    value={filterProvince}
                    onChange={(e) => setFilterProvince(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                  >
                    <option value="">{copy.allProvinces}</option>
                    {INDONESIA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={filterCity}
                    onChange={(e) => setFilterCity(e.target.value)}
                    placeholder={copy.filterCityPlaceholder}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 text-xs sm:text-sm"
                  />
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                  >
                    <option value="">{copy.allCategories}</option>
                    {businessCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {localizeBusinessCategoryName(cat.name, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterProvince('');
                      setFilterCity('');
                      setFilterCategory('');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevFilterModalOpen(false)}
                    className="min-h-[38px] px-5 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Terapkan
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'tagihan' && (
        <section className="space-y-2.5">
          {billingAccessNotice && (
            <div
              role="status"
              className="rounded-2xl bg-[#FFFDF5] border border-amber-200 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-[#92400E]"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-extrabold">Status Akses Tagihan Firestore</p>
                <p className="text-[11px] leading-relaxed font-medium break-words">
                  {billingAccessNotice}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBillingAccessNotice(null)}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-[#92400E] text-[11px] font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Sub-tab switch: Rekap Tagihan vs Tarif Layanan */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white border border-sky-200 p-1.5 shadow-xs">
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => setBillingSubTab('rekap')}
                className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  billingSubTab === 'rekap'
                    ? 'bg-[#FFFDF5] border border-amber-300 text-[#92400E]'
                    : 'text-[#475569] hover:bg-slate-50'
                }`}
              >
                Rekap Tagihan ({filteredBillingGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setBillingSubTab('tarif')}
                className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  billingSubTab === 'tarif'
                    ? 'bg-[#E0F2FE] border border-sky-300 text-[#0369A1]'
                    : 'text-[#475569] hover:bg-slate-50'
                }`}
              >
                Tarif Layanan
              </button>
            </div>
            <button
              type="button"
              disabled={loadingBilling}
              onClick={() => void refreshDevBillingRecap()}
              aria-label={copy.refreshRecapBtn}
              className="shrink-0 min-h-[34px] px-2.5 py-1.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBilling ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{copy.refreshRecapBtn}</span>
            </button>
          </div>

          {billingSubTab === 'tarif' && (
            <form
              onSubmit={handleSaveServiceFeeConfig}
              className="rounded-2xl bg-white border border-sky-200 p-3.5 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#FFFDF5] border border-amber-200 text-[#92400E] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                    {copy.feeConfigTitle}
                  </h2>
                  <p className="text-[11px] text-[#475569]">
                    {copy.feeConfigDesc}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                    {copy.totalFeeLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={feeTotalInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFeeTotalInput(val);
                      const totalNum = Math.max(0, Math.round(Number(val) || 0));
                      const devNum = Math.max(0, Math.round(Number(feeDevShareInput) || 0));
                      if (totalNum >= devNum) {
                        setFeeStoreShareInput(String(totalNum - devNum));
                      }
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-200 text-xs sm:text-sm font-mono font-bold text-[#1E293B]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#92400E] mb-1">
                    {copy.devShareLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={feeDevShareInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFeeDevShareInput(val);
                      const totalNum = Math.max(0, Math.round(Number(feeTotalInput) || 0));
                      const devNum = Math.max(0, Math.round(Number(val) || 0));
                      if (totalNum >= devNum) {
                        setFeeStoreShareInput(String(totalNum - devNum));
                      }
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-amber-200 bg-[#FFFDF5] text-xs sm:text-sm font-mono font-bold text-[#92400E]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                    {copy.storeShareLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={feeStoreShareInput}
                    onChange={(e) => setFeeStoreShareInput(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-[#ECFDF5] text-xs sm:text-sm font-mono font-bold text-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                    {copy.maxLateDaysLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={feeMaxDaysInput}
                    onChange={(e) => setFeeMaxDaysInput(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-200 text-xs sm:text-sm font-mono font-bold text-[#1E293B]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-[#475569]">
                  {copy.currentRateSummary(
                    formatRupiah(feeConfig.totalFee),
                    formatRupiah(feeConfig.developerShare),
                    formatRupiah(feeConfig.storeShare),
                    feeConfig.maxLateDays
                  )}
                </p>
                <button
                  type="submit"
                  disabled={savingFeeConfig}
                  className="btn-pastel-spring min-h-[38px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingFeeConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{copy.saveRateBtn}</span>
                </button>
              </div>
            </form>
          )}

          {billingSubTab === 'rekap' && (
            <>
              {/* Filter bar + compact KPI grid */}
              <div className="rounded-2xl bg-white border border-sky-200 p-3 shadow-xs space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={billingSearch}
                      onChange={(e) => setBillingSearch(e.target.value)}
                      placeholder={copy.billingSearchPlaceholder}
                      className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl border border-sky-200 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setBillingFilterModalOpen(true)}
                    className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      activeBillingFilterCount > 0
                        ? 'bg-[#FFFDF5] border-amber-400 text-[#92400E]'
                        : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {activeBillingFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-extrabold leading-none">
                        {activeBillingFilterCount}
                      </span>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="rounded-xl bg-[#F8FAFC] border border-sky-100 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#475569]">
                      <span className="truncate">{copy.kpiTxTitle}</span>
                      <Receipt className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                    </div>
                    <p className="font-mono text-base font-extrabold text-[#1E293B] tabular-nums">
                      {billingAggregateKpis.totalTransactions}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FFFDF5] border border-amber-200 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#92400E]">
                      <span className="truncate">{copy.kpiDevShareTitle}</span>
                      <Banknote className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    </div>
                    <p className="font-mono text-sm font-extrabold text-[#92400E] tabular-nums truncate">
                      {formatRupiah(billingAggregateKpis.totalDeveloperShare)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#ECFDF5] border border-emerald-200 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-800">
                      <span className="truncate">{copy.kpiStoreShareTitle}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    </div>
                    <p className="font-mono text-sm font-extrabold text-emerald-800 tabular-nums truncate">
                      {formatRupiah(billingAggregateKpis.totalStoreShare)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-rose-50/70 border border-rose-200 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-rose-900">
                      <span className="truncate">{copy.kpiMonitorTitle}</span>
                      <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    </div>
                    <p className="font-mono text-sm font-extrabold text-rose-800 tabular-nums truncate">
                      {copy.overdueCountLabel(billingAggregateKpis.overdueCount)}
                    </p>
                  </div>

                  <div className="hidden sm:block rounded-xl bg-[#F0F9FF] border border-sky-200 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#0369A1]">
                      <span className="truncate">{copy.kpiTotalFeeTitle}</span>
                      <CreditCard className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                    </div>
                    <p className="font-mono text-sm font-extrabold text-[#0369A1] tabular-nums truncate">
                      {formatRupiah(billingAggregateKpis.totalServiceFee)}
                    </p>
                  </div>
                </div>
              </div>

              {filteredBillingGroups.length === 0 ? (
                <div className="rounded-2xl bg-white border border-sky-200 p-6 text-center text-xs sm:text-sm text-[#64748B]">
                  {copy.noBillingMatch}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {paginatedBillingGroups.map((group) => {
                    const isBusy = settlingRootId === group.rootStoreId;
                    const progressPct = Math.min(
                      100,
                      Math.round((group.daysElapsed / Math.max(1, group.maxLateDays)) * 100)
                    );
                    return (
                      <article
                        key={group.rootStoreId}
                        className={`rounded-2xl bg-white border p-3 sm:p-4 shadow-xs space-y-2.5 ${
                          highlightedRootStoreId === group.rootStoreId ? 'ring-2 ring-amber-400 ' : ''
                        }${
                          group.dueStatus === 'overdue'
                            ? 'border-rose-300'
                            : group.dueStatus === 'warning'
                              ? 'border-amber-300'
                              : 'border-sky-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                                {group.mainStore.name}
                              </h3>
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                                {copy.locationsBadge(group.branches.length)}
                              </span>
                              {group.settlementStatus === 'pending_verification' && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                                  {copy.badgePendingVerif}
                                </span>
                              )}
                              {group.dueStatus === 'overdue' && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-extrabold">
                                  {copy.badgeOverdue(group.maxLateDays, group.daysElapsed)}
                                </span>
                              )}
                              {group.dueStatus === 'warning' && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                                  {copy.badgeWarning(group.daysRemaining)}
                                </span>
                              )}
                              {group.totalTransactions === 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                                  {copy.badgePaid}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#475569] truncate">
                              {copy.ownerShort} <strong>{group.mainStore.ownerName || '-'}</strong> ·{' '}
                              {[group.mainStore.city, group.mainStore.province].filter(Boolean).join(', ') || '-'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {group.totalTransactions > 0 && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleVerifyDevSettlement(group, 'mark_paid')}
                                className="min-h-[34px] px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>{copy.confirmPaidBtn}</span>
                              </button>
                            )}
                            {(group.settlement?.status === 'paid' ||
                              group.settlement?.status === 'pending_verification') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleVerifyDevSettlement(group, 'reopen')}
                                className="min-h-[34px] px-3 py-1 rounded-full bg-white hover:bg-slate-50 border border-sky-200 text-[#0369A1] text-[11px] font-bold cursor-pointer disabled:opacity-60"
                              >
                                {copy.reopenBtn}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div className="rounded-xl bg-[#F8FAFC] border border-sky-100 px-2.5 py-1.5">
                            <p className="text-[10px] text-[#64748B]">{copy.incomingTxLabel}</p>
                            <p className="font-mono text-sm font-extrabold text-[#1E293B]">
                              {copy.txUnit(group.totalTransactions)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#F0F9FF] border border-sky-100 px-2.5 py-1.5">
                            <p className="text-[10px] text-[#0369A1]">{copy.kpiTotalFeeTitle}</p>
                            <p className="font-mono text-sm font-extrabold text-[#0369A1]">
                              {formatRupiah(group.totalServiceFee)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#FFFDF5] border border-amber-100 px-2.5 py-1.5">
                            <p className="text-[10px] text-[#92400E]">{copy.kpiDevShareTitle}</p>
                            <p className="font-mono text-sm font-extrabold text-[#92400E]">
                              {formatRupiah(group.totalDeveloperShare)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#ECFDF5] border border-emerald-100 px-2.5 py-1.5">
                            <p className="text-[10px] text-emerald-800">{copy.kpiStoreShareTitle}</p>
                            <p className="font-mono text-sm font-extrabold text-emerald-800">
                              {formatRupiah(group.totalStoreShare)}
                            </p>
                          </div>
                        </div>

                        {group.totalTransactions > 0 && (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-[#475569]">
                              <span>
                                {copy.runningLateText(group.daysElapsed, group.maxLateDays)}
                                {group.dueStatus === 'overdue'
                                  ? ` ${copy.lateOverSuffix(group.daysElapsed - group.maxLateDays)}`
                                  : ` ${copy.lateRemSuffix(group.daysRemaining)}`}
                              </span>
                              {group.oldestUnpaidAt && (
                                <span className="font-mono">
                                  {copy.sinceDate(new Date(group.oldestUnpaidAt).toLocaleDateString(locale))}
                                </span>
                              )}
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  group.dueStatus === 'overdue'
                                    ? 'bg-rose-500'
                                    : group.dueStatus === 'warning'
                                      ? 'bg-amber-500'
                                      : 'bg-sky-500'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {group.settlement?.ownerNote && (
                          <p className="text-[11px] text-[#475569] bg-[#FFFDF5] border border-amber-200 rounded-xl px-2.5 py-1.5">
                            {copy.ownerNotePrefix} <strong>{group.settlement.ownerNote}</strong>
                          </p>
                        )}
                      </article>
                    );
                  })}

                  {billingTotalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-sky-200 px-3 py-1.5">
                      <button
                        type="button"
                        disabled={safeBillingPage <= 1}
                        onClick={() => setBillingPage((p) => Math.max(1, p - 1))}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="text-xs font-bold text-[#475569] tabular-nums">
                        Hal {safeBillingPage} / {billingTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeBillingPage >= billingTotalPages}
                        onClick={() => setBillingPage((p) => Math.min(billingTotalPages, p + 1))}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {billingFilterModalOpen && (
                <div
                  className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
                  role="dialog"
                  aria-modal="true"
                  onClick={() => setBillingFilterModalOpen(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white rounded-3xl max-w-md w-full border border-sky-200 p-4 sm:p-5 shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                        Filter Rekap Tagihan
                      </h3>
                      <button
                        type="button"
                        onClick={() => setBillingFilterModalOpen(false)}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      <select
                        value={billingCategory}
                        onChange={(e) => setBillingCategory(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                      >
                        <option value="">{copy.allCategories}</option>
                        {businessCategories.map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {localizeBusinessCategoryName(cat.name, language)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={billingProvince}
                        onChange={(e) => {
                          setBillingProvince(e.target.value);
                          setBillingCity('');
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                      >
                        <option value="">{copy.allProvinces}</option>
                        {INDONESIA_PROVINCES.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>

                      <select
                        value={billingCity}
                        onChange={(e) => setBillingCity(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                      >
                        <option value="">{copy.allCities}</option>
                        {billingAvailableCities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>

                      <select
                        value={billingStatusFilter}
                        onChange={(e) =>
                          setBillingStatusFilter(
                            e.target.value as
                              | 'all'
                              | 'overdue'
                              | 'warning'
                              | 'pending_verification'
                              | 'unpaid'
                              | 'paid'
                          )
                        }
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
                      >
                        <option value="all">{copy.allBillingStatus}</option>
                        <option value="overdue">{copy.filterOverdue}</option>
                        <option value="warning">{copy.filterWarning}</option>
                        <option value="pending_verification">{copy.filterPendingVerif}</option>
                        <option value="unpaid">{copy.filterUnpaid}</option>
                        <option value="paid">{copy.filterPaid}</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBillingCategory('');
                          setBillingProvince('');
                          setBillingCity('');
                          setBillingStatusFilter('all');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingFilterModalOpen(false)}
                        className="min-h-[38px] px-5 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Terapkan
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {activeTab === 'kategori' && (
        <section className="rounded-2xl bg-white border border-sky-200 p-3.5 sm:p-5 shadow-xs space-y-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
              {copy.bizCatTitle}
            </h2>
            <p className="text-[11px] text-[#475569]">
              {copy.bizCatDesc}
            </p>
          </div>

          <form onSubmit={handleCreateCategory} className="flex gap-2">
            <input
              type="text"
              required
              minLength={2}
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder={copy.newCatPlaceholder}
              className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-200 text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={addingCategory}
              className="btn-pastel-spring shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {addingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{copy.addCatBtn}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {paginatedCategories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl bg-[#F8FAFC] border border-sky-100 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                    {localizeBusinessCategoryName(cat.name, language)}
                  </p>
                  <p className="text-[10px] text-[#64748B] font-mono truncate">{cat.slug}</p>
                </div>
                <button
                  type="button"
                  disabled={deletingCategoryId === cat.id || businessCategories.length <= 1}
                  onClick={() => handleDeleteCategory(cat)}
                  className="shrink-0 min-h-[30px] px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{copy.deleteBtn}</span>
                </button>
              </div>
            ))}
          </div>

          {catTotalPages > 1 && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={safeCatPage <= 1}
                onClick={() => setCategoryPage((p) => Math.max(1, p - 1))}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>
              <span className="text-xs font-bold text-[#475569] tabular-nums">
                Hal {safeCatPage} / {catTotalPages}
              </span>
              <button
                type="button"
                disabled={safeCatPage >= catTotalPages}
                onClick={() => setCategoryPage((p) => Math.min(catTotalPages, p + 1))}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'iklan' && (
        <VideoAdsManager
          title={copy.adsManagerTitle}
          subtitle={copy.adsManagerSub}
          stores={stores}
          businessCategories={businessCategories}
          authToken={devToken}
          onUnauthorized={() => setDevToken(null)}
          onAdsChanged={() => {
            onAdsChanged?.();
            void recordActivity('iklan', 'Memperbarui slot iklan terarah Duluin');
          }}
        />
      )}

      {activeTab === 'info' && (
        <DeveloperAppInfoManager
          onChanged={(activityText) => {
            void recordActivity('info', activityText);
          }}
        />
      )}

      {activeTab === 'hapus' && (
        <section className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white border border-sky-200 p-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => setSystemSubTab('tools')}
              className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                systemSubTab === 'tools'
                  ? 'bg-[#E0F2FE] border border-sky-300 text-[#0369A1]'
                  : 'text-[#475569] hover:bg-slate-50'
              }`}
            >
              APK & Backup
            </button>
            <button
              type="button"
              onClick={() => setSystemSubTab('delete')}
              className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                systemSubTab === 'delete'
                  ? 'bg-rose-50 border border-rose-300 text-rose-700'
                  : 'text-[#475569] hover:bg-slate-50'
              }`}
            >
              Hapus Toko ({stores.length})
            </button>
          </div>

          {systemSubTab === 'tools' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white border border-sky-200 p-3.5 sm:p-4 shadow-xs space-y-2.5">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#0284C7]" />
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                    {copy.apkSectionTitle}
                  </h2>
                </div>
                <p className="text-xs text-[#475569]">
                  {copy.currentApkLine} <strong>v{CURRENT_APP_VERSION}</strong>{' '}
                  {copy.codeLabel(CURRENT_APP_VERSION_CODE)}
                </p>
                <button
                  type="button"
                  onClick={openAppVersionModal}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{copy.openApkModalBtn}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-sky-200 p-3.5 sm:p-4 shadow-xs space-y-2.5">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[#059669]" />
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                    {copy.backupSectionTitle}
                  </h2>
                </div>
                <p className="text-xs text-[#475569]">
                  {copy.backupSectionDesc}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={handleExportDevBackup}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-emerald-200 text-[#047857] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{copy.exportJsonBtn}</span>
                  </button>
                  <label className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>{copy.importJsonBtn}</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleImportDevBackup(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {systemSubTab === 'delete' && (
            <div className="rounded-2xl bg-white border border-rose-200 p-3.5 sm:p-4 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-rose-900">
                    {copy.permDeleteSectionTitle}
                  </h2>
                  <p className="text-[11px] text-[#475569]">
                    {copy.permDeleteSectionDesc}
                  </p>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={deleteSearch}
                    onChange={(e) => setDeleteSearch(e.target.value)}
                    placeholder={copy.searchStoreShortPlaceholder}
                    className="w-full min-h-[36px] pl-8 pr-3 py-1 rounded-xl border border-rose-200 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                {paginatedDeleteStores.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl bg-rose-50/40 border border-rose-100 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                        {s.name} ({copy.idBadge(s.id)})
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {s.city || '-'} · {copy.cashierShort} {s.userId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="shrink-0 min-h-[32px] px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{copy.deleteStoreBtn}</span>
                    </button>
                  </div>
                ))}
              </div>

              {deleteTotalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={safeDeletePage <= 1}
                    onClick={() => setDeletePage((p) => Math.max(1, p - 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="text-xs font-bold text-[#475569] tabular-nums">
                    Hal {safeDeletePage} / {deleteTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeDeletePage >= deleteTotalPages}
                    onClick={() => setDeletePage((p) => Math.min(deleteTotalPages, p + 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto border border-sky-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.editModalTitle(editTarget.name)}
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStore} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">{copy.fieldStoreName}</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldOwnerName}</label>
                  <input
                    type="text"
                    value={editOwnerName}
                    onChange={(e) => setEditOwnerName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldBizCat}</label>
                  <select
                    value={editBusinessCategory}
                    onChange={(e) => setEditBusinessCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                  >
                    <option value="">{copy.selectPlaceholder}</option>
                    {businessCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {localizeBusinessCategoryName(c.name, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldProvince}</label>
                  <select
                    value={editProvince}
                    onChange={(e) => setEditProvince(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                  >
                    <option value="">{copy.selectProvincePlaceholder}</option>
                    {INDONESIA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldCity}</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{copy.fieldAddress}</label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldCashierId}</label>
                  <input
                    type="text"
                    required
                    value={editUserId}
                    onChange={(e) => setEditUserId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldNewCashierPass}</label>
                  <input
                    type="password"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder={copy.leaveBlankKeep}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldOwnerId}</label>
                  <input
                    type="text"
                    required
                    value={editOwnerUserId}
                    onChange={(e) => setEditOwnerUserId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.fieldNewOwnerPass}</label>
                  <input
                    type="password"
                    value={editNewOwnerPassword}
                    onChange={(e) => setEditNewOwnerPassword(e.target.value)}
                    placeholder={copy.leaveBlankKeep}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 text-xs font-bold cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-[#0284C7] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {editSaving ? copy.savingBtn : copy.saveChangesBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAppVersionModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-sky-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                {copy.apkModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowAppVersionModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {appVerError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {tr(appVerError)}
              </div>
            )}

            {appVerLoading ? (
              <div className="py-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#0284C7] mx-auto" />
              </div>
            ) : (
              <form onSubmit={handleSaveAppVersionConfig} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">{copy.apkLatestVerLabel}</label>
                    <input
                      type="text"
                      required
                      value={appVerLatest}
                      onChange={(e) => setAppVerLatest(e.target.value)}
                      placeholder="1.0.0"
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{copy.apkVerCodeLabel}</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={appVerCode}
                      onChange={(e) => setAppVerCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.apkUrlLabel}</label>
                  <input
                    type="url"
                    required
                    value={appVerApkUrl}
                    onChange={(e) => setAppVerApkUrl(e.target.value)}
                    placeholder="https://smart-asisten-baby-cwuy.netlify.app/downloads/duluin.apk"
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{copy.apkNotesLabel}</label>
                  <textarea
                    rows={3}
                    value={appVerNotes}
                    onChange={(e) => setAppVerNotes(e.target.value)}
                    placeholder={copy.apkNotesPlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appVerForce}
                    onChange={(e) => setAppVerForce(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  <span>{copy.apkForceLabel}</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAppVersionModal(false)}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 text-xs font-bold cursor-pointer"
                  >
                    {copy.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={appVerSaving}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-[#0284C7] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {appVerSaving ? copy.savingBtn : copy.saveConfigBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-rose-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-rose-600 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {copy.confirmDeleteTitle}
                </h3>
                <p className="text-xs text-[#475569]">
                  {copy.confirmDeleteDescBefore} <strong>{deleteTarget.name}</strong> ({copy.idBadge(deleteTarget.id)}){copy.confirmDeleteDescAfter}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 text-xs font-bold cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteStore}
                className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {deleting ? copy.deletingBtn : copy.confirmDeleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
