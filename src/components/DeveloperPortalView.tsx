import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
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
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  RefreshCw,
  Search,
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
import { safeFetchJson } from '../services/apiClient';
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
  const { tr } = useI18n();

  const [devToken, setDevToken] = useState<string | null>(initialDevToken);
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (initialDevToken) setDevToken(initialDevToken);
  }, [initialDevToken]);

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

  const syncDevPortal = useCallback(
    async (token: string, options?: { isInitialLoginSync?: boolean }) => {
      setLoadingStores(true);
      try {
        const localSnap = await loadDeveloperDeviceSnapshot().catch(() => null);
        const cats = await dataRepository.listBusinessCategories().catch(() => DEFAULT_BUSINESS_CATEGORIES);
        setBusinessCategories(cats);

        if (token === 'offline-dev' || !isOnline) {
          let resolvedStores = localSnap?.stores || [];
          if (isFirebaseConfigured && isOnline) {
            const fsStores = await listStoresFromFirestore().catch(() => null);
            if (fsStores !== null) resolvedStores = fsStores;
          }
          setStores(resolvedStores);
          if (localSnap?.state) setLastActivity(localSnap.state);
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

        let serverStores: StoreAdminRecord[] = [];
        let serverVideos: AdVideoRecord[] = [];
        let serverBanners: AdBannerRecord[] = [];
        let serverState: DeveloperStateRecord | undefined;
        let serverBackupRows: DeveloperStoreBackupRow[] = [];

        if (syncRes.backendAvailable) {
          if (syncRes.status === 401) {
            void unsubscribeCurrentPushDevice();
            clearDevSession();
            setDevToken(null);
            setAuthError('Sesi Pengembang berakhir. Silakan login kembali.');
            return;
          }
          if (syncRes.ok && syncRes.data) {
            serverStores = syncRes.data.stores || [];
            serverVideos = syncRes.data.videos || [];
            serverBanners = syncRes.data.banners || [];
            serverState = syncRes.data.state;
            serverBackupRows = syncRes.data.storeBackupRows || [];
          }
        }

        if (isFirebaseConfigured && isOnline) {
          const fsStores = await listStoresFromFirestore().catch(() => []);
          if (fsStores.length > 0 && serverStores.length === 0) {
            serverStores = fsStores;
          } else if (fsStores.length > 0) {
            const map = new Map(serverStores.map((s) => [s.id, s]));
            for (const fs of fsStores) {
              if (!map.has(fs.id)) serverStores.push(fs);
            }
            serverStores.sort((a, b) => a.id - b.id);
          }

          if (serverVideos.length === 0 && serverBanners.length === 0) {
            const fsAds = await fetchDeveloperAdsFromFirestore().catch(() => ({
              videos: [] as AdVideoRecord[],
              banners: [] as AdBannerRecord[],
            }));
            if (fsAds.videos.length > 0) serverVideos = fsAds.videos;
            if (fsAds.banners.length > 0) serverBanners = fsAds.banners;
          } else {
            for (const v of serverVideos) void upsertDeveloperAdInFirestore('video', v).catch(() => {});
            for (const b of serverBanners) void upsertDeveloperAdInFirestore('banner', b).catch(() => {});
          }
        }

        if (serverStores.length === 0 && localSnap?.stores?.length) {
          serverStores = localSnap.stores;
        }

        setStores(serverStores);
        if (options?.isInitialLoginSync) {
          const active = serverStores.find((s) => s.isRegistered && s.isActive);
          onStoresChanged(active);
        }

        const latestState: DeveloperStateRecord = serverState ||
          localSnap?.state || {
            lastTab: 'pelanggan',
            lastActivityText: 'Masuk Portal Pengembang',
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
        setNotice({
          type: 'err',
          text: err instanceof Error ? tr(err.message) : 'Gagal memuat data Pengembang.',
        });
      } finally {
        setLoadingStores(false);
      }
    },
    [isOnline, onStoresChanged, tr]
  );

  useEffect(() => {
    if (devToken) void syncDevPortal(devToken, { isInitialLoginSync: true });
    return () => {
      revokeDevMediaUrls();
    };
  }, [devToken, syncDevPortal]);

  useEffect(() => {
    if (!devToken) return;
    const unsubFee = dataRepository.subscribeServiceFeeConfig((cfg) => {
      setFeeConfig(cfg);
      setFeeTotalInput(String(cfg.totalFee));
      setFeeDevShareInput(String(cfg.developerShare));
      setFeeStoreShareInput(String(cfg.storeShare));
      setFeeMaxDaysInput(String(cfg.maxLateDays));
      setBillingSyncNonce((n) => n + 1);
    });

    if (!isFirebaseConfigured) {
      return () => {
        unsubFee?.();
      };
    }

    const unsubStores = subscribeStoresInFirestore(setStores);
    const unsubCats = subscribeBusinessCategoriesInFirestore(setBusinessCategories);
    const unsubSettlements = subscribeAllBillingSettlementsInFirestore(() =>
      setBillingSyncNonce((n) => n + 1)
    );
    return () => {
      unsubFee?.();
      unsubStores();
      unsubCats();
      unsubSettlements?.();
    };
  }, [devToken]);

  const allStoreIdsKey = useMemo(() => stores.map((s) => s.id).join(','), [stores]);

  useEffect(() => {
    if (!devToken || !isFirebaseConfigured || !allStoreIdsKey) return;
    const ids = allStoreIdsKey
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    const unsubOrders = subscribeMultipleStoreOrdersInFirestore(ids, () => {
      setBillingSyncNonce((n) => n + 1);
    });
    return () => {
      unsubOrders?.();
    };
  }, [devToken, allStoreIdsKey]);

  const refreshDevBillingRecap = useCallback(async () => {
    if (!devToken) return;
    setLoadingBilling(true);
    try {
      const res = await dataRepository.fetchDevBillingRecap(devToken, stores);
      setFeeConfig(res.config);
      setBillingGroups(res.groups);
    } catch {
      // keep existing groups on transient error
    } finally {
      setLoadingBilling(false);
    }
  }, [devToken, stores]);

  useEffect(() => {
    if (devToken) {
      void refreshDevBillingRecap();
    }
  }, [devToken, refreshDevBillingRecap, billingSyncNonce]);

  const knownBillingSignalsRef = React.useRef<Map<number, string>>(new Map());
  const billingAlertsHydratedRef = React.useRef(false);

  useEffect(() => {
    if (!devToken) {
      knownBillingSignalsRef.current.clear();
      billingAlertsHydratedRef.current = false;
      return;
    }
    if (billingGroups.length === 0) return;

    const map = knownBillingSignalsRef.current;
    if (!billingAlertsHydratedRef.current) {
      for (const g of billingGroups) {
        map.set(
          g.rootStoreId,
          `${g.settlementStatus}:${g.settlement?.confirmedAt || ''}:${g.dueStatus}`
        );
      }
      billingAlertsHydratedRef.current = true;
      return;
    }

    for (const g of billingGroups) {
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
          title: `Pembayaran Masuk dari ${g.mainStore.name}`,
          body: `${g.totalTransactions} transaksi · Bagian Pengembang ${formatRupiah(g.totalDeveloperShare)} menunggu verifikasi lunas.`,
          tag: `duluin-dev-billing-pay-${g.rootStoreId}-${g.settlement?.confirmedAt || ''}`,
          data: {
            targetRole: 'developer',
            tab: 'tagihan',
            storeId: g.rootStoreId,
          },
        });
      } else if (g.dueStatus === 'overdue' && prevParts[2] !== 'overdue' && g.totalTransactions > 0) {
        const todayStamp = new Date().toISOString().slice(0, 10);
        void triggerSystemNotification({
          dedupeKey: `dev-overdue-${g.rootStoreId}-${todayStamp}`,
          title: `Tagihan Jatuh Tempo · ${g.mainStore.name}`,
          body: `Sudah melewati batas ${g.maxLateDays} hari · Bagian Pengembang ${formatRupiah(g.totalDeveloperShare)}.`,
          tag: `duluin-dev-overdue-${g.rootStoreId}-${todayStamp}`,
          data: {
            targetRole: 'developer',
            tab: 'tagihan',
            storeId: g.rootStoreId,
          },
        });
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
    onFocusConsumed?.();
  }, [devToken, focusTab, focusStoreId, onFocusConsumed]);

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanPass = devPasswordInput.trim();
    if (!cleanPass) {
      setAuthError('Password Pengembang wajib diisi.');
      return;
    }
    setAuthLoading(true);
    try {
      const result = await authenticateDeveloperAccount(cleanPass, isOnline, '/api/dev/login');
      setDevToken(result.token);
      setDevPasswordInput('');
      void syncPushSubscriptionWithServer({ role: 'developer', token: result.token });
    } catch (err: unknown) {
      setAuthError(tr(toFriendlyAuthError(err, 'Password Pengembang salah.')));
    } finally {
      setAuthLoading(false);
    }
  };

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const prov = filterProvince.trim().toLowerCase();
    const cat = filterCategory.trim().toLowerCase();
    const cityQ = filterCity.trim().toLowerCase();

    return stores.filter((s) => {
      if (prov && (s.province || '').trim().toLowerCase() !== prov) return false;
      if (cat && (s.businessCategory || '').trim().toLowerCase() !== cat) return false;
      if (cityQ && !(s.city || '').trim().toLowerCase().includes(cityQ)) return false;
      if (q) {
        const hay = `${s.name} ${s.ownerName || ''} ${s.userId} ${s.ownerUserId || ''} ${s.city || ''} ${s.province || ''} ${s.businessCategory || ''} ${s.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stores, searchQuery, filterProvince, filterCategory, filterCity]);

  const deleteFilteredStores = useMemo(() => {
    const q = deleteSearch.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        String(s.id).includes(q)
    );
  }, [stores, deleteSearch]);

  const billingAvailableCities = useMemo(() => {
    const set = new Set<string>();
    const provFilter = billingProvince.trim().toLowerCase();
    for (const st of stores) {
      if (provFilter && (st.province || '').trim().toLowerCase() !== provFilter) continue;
      if (st.city && st.city.trim()) set.add(st.city.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [stores, billingProvince]);

  const filteredBillingGroups = useMemo(() => {
    const q = billingSearch.trim().toLowerCase();
    const cat = billingCategory.trim().toLowerCase();
    const prov = billingProvince.trim().toLowerCase();
    const city = billingCity.trim().toLowerCase();

    return billingGroups.filter((g) => {
      const main = g.mainStore;
      const matchesCat =
        !cat ||
        (main.businessCategory || '').trim().toLowerCase() === cat ||
        g.branches.some((b) => (b.businessCategory || '').trim().toLowerCase() === cat);
      if (!matchesCat) return false;

      const matchesProv =
        !prov ||
        (main.province || '').trim().toLowerCase() === prov ||
        g.branches.some((b) => (b.province || '').trim().toLowerCase() === prov);
      if (!matchesProv) return false;

      const matchesCity =
        !city ||
        (main.city || '').trim().toLowerCase() === city ||
        g.branches.some((b) => (b.city || '').trim().toLowerCase() === city);
      if (!matchesCity) return false;

      if (q) {
        const hay = `${main.name} ${main.ownerName || ''} ${main.userId} ${main.city || ''} ${g.branches
          .map((b) => `${b.storeName} ${b.city}`)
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
        text: `Bagian Pengembang (${formatRupiah(developerShare)}) + Bagian Toko (${formatRupiah(storeShare)}) harus sama dengan Total Biaya (${formatRupiah(totalFee)}).`,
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
        text: `Konfigurasi biaya layanan disimpan: ${formatRupiah(saved.totalFee)}/transaksi (Pengembang ${formatRupiah(saved.developerShare)} + Toko ${formatRupiah(saved.storeShare)}, batas ${saved.maxLateDays} hari).`,
      });
      await recordActivity('tagihan', `Memperbarui tarif biaya layanan ${formatRupiah(saved.totalFee)}`);
      setBillingSyncNonce((n) => n + 1);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi biaya layanan.',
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
            ? `Tagihan "${group.mainStore.name}" diverifikasi LUNAS.`
            : `Status tagihan "${group.mainStore.name}" dibuka ulang.`,
      });
      await recordActivity(
        'tagihan',
        `${action === 'mark_paid' ? 'Melunasi' : 'Membuka ulang'} tagihan ${group.mainStore.name}`
      );
      setBillingSyncNonce((n) => n + 1);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui status pelunasan toko.',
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
          ? `Toko "${store.name}" diaktifkan kembali.`
          : `Toko "${store.name}" dinonaktifkan sementara.`,
      });
      await recordActivity('pelanggan', `${nextActive ? 'Mengaktifkan' : 'Menonaktifkan'} toko ${store.name}`);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah status toko.' });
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
      setNotice({ type: 'ok', text: `Data toko "${editName}" berhasil diperbarui.` });
      await recordActivity('pelanggan', `Mengedit data toko ${editName}`);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memperbarui data toko.' });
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
      setNotice({ type: 'ok', text: `Toko "${deleteTarget.name}" dan datanya berhasil dihapus.` });
      await recordActivity('hapus', `Menghapus toko ${deleteTarget.name}`);
      setDeleteTarget(null);
      onStoresChanged();
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus toko.' });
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
          a.name.localeCompare(b.name, 'id')
        )
      );
      setNewCategoryName('');
      setNotice({ type: 'ok', text: `Kategori usaha "${created.name}" ditambahkan.` });
      await recordActivity('kategori', `Menambah kategori usaha ${created.name}`);
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menambah kategori usaha.' });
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
      setNotice({ type: 'ok', text: `Kategori "${cat.name}" dihapus.` });
      await recordActivity('kategori', `Menghapus kategori usaha ${cat.name}`);
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus kategori.' });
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
      setAppVerError(err instanceof Error ? err.message : 'Gagal memuat versi APK.');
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
        text: `Versi APK terbaru v${saved.latest_version} (Code ${saved.version_code}) disimpan.`,
      });
      await recordActivity('hapus', `Memperbarui versi APK v${saved.latest_version}`);
      onAppVersionUpdated?.();
    } catch (err: unknown) {
      setAppVerError(err instanceof Error ? err.message : 'Gagal menyimpan versi APK.');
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
      setNotice({ type: 'ok', text: 'Backup Pengembang berhasil diunduh.' });
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengekspor backup.' });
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
        text: `Restore berhasil (${imported.storesCount} toko, ${imported.mediaCount} media).`,
      });
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memulihkan backup.' });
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
          <span>Kembali</span>
        </button>

        <section className="rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center gap-3.5">
            <DuluinLogoMark className="w-12 h-12 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
                Portal Pengembang Duluin
              </h1>
              <p className="text-xs text-[#475569]">
                Kelola toko terdaftar, kategori usaha, iklan terarah & APK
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
                Password Pengembang
              </label>
              <div className="relative">
                <input
                  type={showDevPass ? 'text' : 'password'}
                  required
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder="Masukkan Password Pengembang"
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
              <span>{authLoading ? 'Memverifikasi...' : 'Masuk Pengembang'}</span>
            </button>
          </form>
        </section>
      </main>
    );
  }

  const activeCount = stores.filter((s) => s.isActive).length;
  const totalProducts = stores.reduce((sum, s) => sum + (s.productCount || 0), 0);

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 sm:pb-32 space-y-5 overflow-x-clip">
      <section className="rounded-3xl bg-white/95 border border-sky-200 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <DuluinLogoMark className="w-12 h-12 shrink-0" />
          <div>
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              Portal Pengembang Duluin
            </h1>
            <p className="text-xs text-[#475569]">
              {lastActivity?.lastActivityText || 'Sistem aktif & seluruh toko GRATIS tanpa langganan'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => devToken && syncDevPortal(devToken)}
            disabled={loadingStores}
            className="min-h-[40px] px-3.5 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStores ? 'animate-spin' : ''}`} />
            <span>Sinkronkan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void unsubscribeCurrentPushDevice();
              clearDevSession();
              setDevToken(null);
              if (onLogoutDeveloper) {
                onLogoutDeveloper();
              } else {
                onBackHome();
              }
            }}
            className="min-h-[40px] px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </section>

      <NotificationPermissionBanner role="developer" token={devToken} compact />

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#475569]">Total Toko</p>
          <p className="font-display text-2xl font-black text-[#1E293B] mt-1">{stores.length}</p>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#475569]">Toko Aktif</p>
          <p className="font-display text-2xl font-black text-[#059669] mt-1">{activeCount}</p>
        </div>
        <div className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#475569]">Total SKU Toko</p>
          <p className="font-display text-2xl font-black text-[#0284C7] mt-1">{totalProducts}</p>
        </div>
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('pelanggan')}
          className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'pelanggan'
              ? 'bg-[#E0F2FE] border-sky-400 text-[#0369A1] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
          }`}
        >
          <Store className="w-4 h-4 shrink-0" />
          <span>Daftar Toko</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tagihan')}
          className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'tagihan'
              ? 'bg-[#FFFDF5] border-amber-400 text-[#92400E] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-amber-50/50'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span>Biaya Layanan</span>
          {billingAttentionCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none">
              {billingAttentionCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kategori')}
          className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'kategori'
              ? 'bg-[#ECFDF5] border-emerald-400 text-[#047857] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-emerald-50/50'
          }`}
        >
          <Tag className="w-4 h-4 shrink-0" />
          <span>Kategori Usaha</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('iklan')}
          className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'iklan'
              ? 'bg-[#FFFBEB] border-amber-400 text-[#92400E] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-amber-50/50'
          }`}
        >
          <Film className="w-4 h-4 shrink-0" />
          <span>Iklan Terarah</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('hapus')}
          className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'hapus'
              ? 'bg-[#F0F9FF] border-sky-400 text-[#0369A1] shadow-xs'
              : 'bg-white border-sky-200 text-[#1E293B] hover:bg-sky-50'
          }`}
        >
          <HardDrive className="w-4 h-4 shrink-0" />
          <span>APK & Backup Data</span>
        </button>
      </section>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-full hover:bg-white/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'pelanggan' && (
        <section className="space-y-4">
          <div className="rounded-3xl bg-white border border-sky-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                  Daftar Toko Terdaftar ({filteredStores.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Seluruh toko terdaftar otomatis aktif dan gratis tanpa batas waktu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegisterForm((v) => !v)}
                className="btn-pastel-spring min-h-[42px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {showRegisterForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showRegisterForm ? 'Tutup Form' : 'Daftarkan Toko Baru'}</span>
              </button>
            </div>

            {showRegisterForm && (
              <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-4">
                <StoreRegistrationForm
                  isOnline={isOnline}
                  onSuccess={async (store) => {
                    setShowRegisterForm(false);
                    setNotice({ type: 'ok', text: `Toko "${store.name}" berhasil didaftarkan.` });
                    if (devToken) await syncDevPortal(devToken);
                    onStoresChanged(store);
                  }}
                  onCancel={() => setShowRegisterForm(false)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama toko / User ID..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-sky-200 text-xs sm:text-sm"
                />
              </div>

              <select
                value={filterProvince}
                onChange={(e) => setFilterProvince(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="">Semua Provinsi</option>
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
                placeholder="Filter Kabupaten/Kota..."
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 text-xs sm:text-sm"
              />

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="">Semua Kategori Usaha</option>
                {businessCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredStores.length === 0 ? (
            <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center text-sm text-[#64748B]">
              Belum ada toko yang cocok dengan filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredStores.map((store) => (
                <article
                  key={store.id}
                  className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                          ID #{store.id}
                        </span>
                        <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                          {store.name}
                        </h3>
                        {store.isBranch && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Cabang
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475569]">
                        Kategori: <strong>{store.businessCategory || '-'}</strong> · Produk:{' '}
                        <strong>{store.productCount || 0}</strong>
                      </p>
                      {(store.city || store.province) && (
                        <p className="text-xs text-[#475569] inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                          <span>{[store.city, store.province].filter(Boolean).join(', ')}</span>
                        </p>
                      )}
                      <p className="text-[11px] text-[#475569]">
                        Owner: <strong>{store.ownerName || '-'}</strong> · Kasir:{' '}
                        <span className="font-mono">{store.userId}</span> · Owner ID:{' '}
                        <span className="font-mono">{store.ownerUserId || store.userId}</span>
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                        store.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {store.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-sky-100">
                    <button
                      type="button"
                      disabled={togglingStoreId === store.id}
                      onClick={() => handleToggleStoreActive(store)}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                        store.isActive
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {store.isActive ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Nonaktifkan</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Aktifkan</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditStore(store)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(store)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'tagihan' && (
        <section className="space-y-5">
          {/* 1. Konfigurasi Tarif Default Biaya Layanan Aplikasi */}
          <form
            onSubmit={handleSaveServiceFeeConfig}
            className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-[#FFFDF5] border border-amber-200 text-[#92400E] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    Konfigurasi Default Biaya Layanan Aplikasi
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Berlaku untuk seluruh transaksi order (Cash, Transfer Bank, E-Wallet). Default:
                    Rp5.000 = Rp3.500 Pengembang + Rp1.500 Toko, batas maksimal 30 hari.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loadingBilling}
                onClick={() => void refreshDevBillingRecap()}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingBilling ? 'animate-spin' : ''}`} />
                <span>Segarkan Rekap</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Total Biaya / Transaksi (Rp)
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
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm font-mono font-bold text-[#1E293B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#92400E] mb-1">
                  Bagian Pengembang (Rp)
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
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-200 bg-[#FFFDF5] text-sm font-mono font-bold text-[#92400E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-800 mb-1">
                  Bagian / Insentif Toko (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={feeStoreShareInput}
                  onChange={(e) => setFeeStoreShareInput(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-[#ECFDF5] text-sm font-mono font-bold text-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Batas Keterlambatan (Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={feeMaxDaysInput}
                  onChange={(e) => setFeeMaxDaysInput(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm font-mono font-bold text-[#1E293B]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#475569]">
                Tarif aktif saat ini: <strong>{formatRupiah(feeConfig.totalFee)}</strong> (Pengembang{' '}
                <strong>{formatRupiah(feeConfig.developerShare)}</strong> + Toko{' '}
                <strong>{formatRupiah(feeConfig.storeShare)}</strong> · Batas{' '}
                <strong>{feeConfig.maxLateDays} hari</strong>)
              </p>
              <button
                type="submit"
                disabled={savingFeeConfig}
                className="btn-pastel-spring min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingFeeConfig && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan Konfigurasi Tarif</span>
              </button>
            </div>
          </form>

          {/* 2. Filter Multi-Dimensi Rekap Tagihan Toko */}
          <div className="rounded-3xl bg-white border border-sky-200 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={billingSearch}
                  onChange={(e) => setBillingSearch(e.target.value)}
                  placeholder="Cari toko / owner / cabang..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-sky-200 text-xs sm:text-sm"
                />
              </div>

              <select
                value={billingCategory}
                onChange={(e) => setBillingCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="">Semua Kategori Usaha</option>
                {businessCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={billingProvince}
                onChange={(e) => {
                  setBillingProvince(e.target.value);
                  setBillingCity('');
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="">Semua Provinsi</option>
                {INDONESIA_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>

              <select
                value={billingCity}
                onChange={(e) => setBillingCity(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="">Semua Kota / Kabupaten</option>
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
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm"
              >
                <option value="all">Semua Status Tagihan</option>
                <option value="overdue">Melewati Batas 30 Hari</option>
                <option value="warning">Mendekati Batas (Sisa ≤ 7 Hari)</option>
                <option value="pending_verification">Menunggu Verifikasi Lunas</option>
                <option value="unpaid">Ada Tagihan Berjalan</option>
                <option value="paid">Lunas / Rp0</option>
              </select>
            </div>

            {/* 3. Kartu Ringkasan Agregat Sesuai Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                  <span>Total Transaksi</span>
                  <Receipt className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {billingAggregateKpis.totalTransactions}
                </p>
                <p className="text-[11px] text-[#475569]">
                  Cash {billingAggregateKpis.cashCount} · Bank {billingAggregateKpis.bankCount} ·
                  E-Wallet {billingAggregateKpis.ewalletCount}
                </p>
              </div>

              <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0369A1]">
                  <span>Total Biaya Layanan</span>
                  <CreditCard className="w-4 h-4 text-[#0284C7]" />
                </div>
                <p className="font-mono text-xl font-extrabold text-[#0369A1] tabular-nums">
                  {formatRupiah(billingAggregateKpis.totalServiceFee)}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {filteredBillingGroups.length} grup toko (utama + cabang)
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFFDF5] border border-amber-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[#92400E]">
                  <span>Bagian Pengembang</span>
                  <Banknote className="w-4 h-4 text-amber-600" />
                </div>
                <p className="font-mono text-xl font-extrabold text-[#92400E] tabular-nums">
                  {formatRupiah(billingAggregateKpis.totalDeveloperShare)}
                </p>
                <p className="text-[11px] text-[#78350F]">
                  {formatRupiah(feeConfig.developerShare)} / transaksi
                </p>
              </div>

              <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                  <span>Bagian Toko</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-mono text-xl font-extrabold text-emerald-800 tabular-nums">
                  {formatRupiah(billingAggregateKpis.totalStoreShare)}
                </p>
                <p className="text-[11px] text-emerald-700">
                  {formatRupiah(feeConfig.storeShare)} / transaksi
                </p>
              </div>

              <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-rose-900">
                  <span>Pantauan 30 Hari</span>
                  <Clock className="w-4 h-4 text-rose-600" />
                </div>
                <p className="font-mono text-2xl font-extrabold text-rose-800 tabular-nums">
                  {billingAggregateKpis.overdueCount} Lewat
                </p>
                <p className="text-[11px] text-rose-800">
                  {billingAggregateKpis.warningCount} mendekati · {billingAggregateKpis.pendingCount}{' '}
                  verifikasi
                </p>
              </div>
            </div>
          </div>

          {/* 4. Daftar Rekap Tagihan Per Grup Toko (Utama + Cabang) */}
          {filteredBillingGroups.length === 0 ? (
            <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center text-sm text-[#64748B]">
              Tidak ada grup toko yang sesuai dengan filter tagihan saat ini.
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredBillingGroups.map((group) => {
                const isBusy = settlingRootId === group.rootStoreId;
                const progressPct = Math.min(
                  100,
                  Math.round((group.daysElapsed / Math.max(1, group.maxLateDays)) * 100)
                );
                return (
                  <article
                    key={group.rootStoreId}
                    className={`rounded-3xl bg-white border p-4 sm:p-5 shadow-xs space-y-3.5 ${
                      highlightedRootStoreId === group.rootStoreId ? 'ring-2 ring-amber-400 ' : ''
                    }${
                      group.dueStatus === 'overdue'
                        ? 'border-rose-300'
                        : group.dueStatus === 'warning'
                          ? 'border-amber-300'
                          : 'border-sky-200'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                            {group.mainStore.name}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                            {group.branches.length} Lokasi
                          </span>
                          {group.settlementStatus === 'pending_verification' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold">
                              Menunggu Verifikasi Lunas
                            </span>
                          )}
                          {group.dueStatus === 'overdue' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-extrabold">
                              Melewati {group.maxLateDays} Hari ({group.daysElapsed} hari)
                            </span>
                          )}
                          {group.dueStatus === 'warning' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold">
                              Mendekati Batas (Sisa {group.daysRemaining} hari)
                            </span>
                          )}
                          {group.totalTransactions === 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                              Lunas
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#475569]">
                          Owner: <strong>{group.mainStore.ownerName || '-'}</strong> ·{' '}
                          {group.mainStore.businessCategory || '-'} ·{' '}
                          {[group.mainStore.city, group.mainStore.province].filter(Boolean).join(', ') ||
                            '-'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {group.totalTransactions > 0 && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerifyDevSettlement(group, 'mark_paid')}
                            className="min-h-[40px] px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>Konfirmasi Lunas</span>
                          </button>
                        )}
                        {(group.settlement?.status === 'paid' ||
                          group.settlement?.status === 'pending_verification') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerifyDevSettlement(group, 'reopen')}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-sky-200 text-[#0369A1] text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            Buka Ulang
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Ringkasan Angka + Batas 30 Hari */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="rounded-2xl bg-[#F8FAFC] border border-sky-100 p-3">
                        <p className="text-[#64748B]">Transaksi Masuk</p>
                        <p className="font-mono text-base font-extrabold text-[#1E293B] mt-0.5">
                          {group.totalTransactions} tx
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          Cash {group.cashCount} · Bank {group.bankCount} · EW {group.ewalletCount}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F0F9FF] border border-sky-100 p-3">
                        <p className="text-[#0369A1]">Total Biaya Layanan</p>
                        <p className="font-mono text-base font-extrabold text-[#0369A1] mt-0.5">
                          {formatRupiah(group.totalServiceFee)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FFFDF5] border border-amber-100 p-3">
                        <p className="text-[#92400E]">Bagian Pengembang</p>
                        <p className="font-mono text-base font-extrabold text-[#92400E] mt-0.5">
                          {formatRupiah(group.totalDeveloperShare)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-100 p-3">
                        <p className="text-emerald-800">Bagian Toko</p>
                        <p className="font-mono text-base font-extrabold text-emerald-800 mt-0.5">
                          {formatRupiah(group.totalStoreShare)}
                        </p>
                      </div>
                    </div>

                    {/* Progress 30 Hari */}
                    {group.totalTransactions > 0 && (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#475569]">
                          <span>
                            Keterlambatan berjalan: {group.daysElapsed} / {group.maxLateDays} hari
                            {group.dueStatus === 'overdue'
                              ? ` (Lewat ${group.daysElapsed - group.maxLateDays} hari!)`
                              : ` (Sisa ${group.daysRemaining} hari)`}
                          </span>
                          {group.oldestUnpaidAt && (
                            <span className="font-mono">
                              Sejak {new Date(group.oldestUnpaidAt).toLocaleDateString('id-ID')}
                            </span>
                          )}
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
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
                      <p className="text-xs text-[#475569] bg-[#FFFDF5] border border-amber-200 rounded-xl px-3 py-2">
                        Catatan Owner: <strong>{group.settlement.ownerNote}</strong>
                      </p>
                    )}

                    {/* Rincian Cabang bila lebih dari 1 lokasi */}
                    {group.branches.length > 1 && (
                      <div className="rounded-2xl border border-sky-100 bg-[#F8FAFC] p-3 space-y-1.5">
                        <p className="text-[11px] font-bold text-[#475569]">
                          Rincian Lokasi (Toko Utama + Cabang):
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {group.branches.map((br) => (
                            <div
                              key={br.storeId}
                              className="rounded-xl bg-white border border-sky-100 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-[#1E293B] truncate">
                                  {br.storeName}
                                </p>
                                <p className="text-[11px] text-[#64748B]">
                                  Cash {br.cashCount} · Bank {br.bankCount} · EW {br.ewalletCount}
                                </p>
                              </div>
                              <div className="text-right font-mono shrink-0">
                                <p className="font-bold text-[#0369A1]">
                                  {formatRupiah(br.totalServiceFee)}
                                </p>
                                <p className="text-[10px] text-[#92400E]">
                                  Dev {formatRupiah(br.totalDeveloperShare)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'kategori' && (
        <section className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-5">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
              Kategori Usaha Toko
            </h2>
            <p className="text-xs text-[#475569]">
              Kategori ini muncul saat pendaftaran toko baru, filter pencarian konsumen, dan target iklan.
            </p>
          </div>

          <form onSubmit={handleCreateCategory} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              minLength={2}
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Contoh: Toko Bangunan, Pet Shop, Toko Elektronik..."
              className="flex-1 min-h-[44px] px-4 py-2 rounded-2xl border border-sky-200 text-sm"
            />
            <button
              type="submit"
              disabled={addingCategory}
              className="btn-pastel-spring min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {addingCategory ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Tambah Kategori</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {businessCategories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl bg-[#F8FAFC] border border-sky-100 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-[#1E293B]">{cat.name}</p>
                  <p className="text-[11px] text-[#64748B] font-mono">{cat.slug}</p>
                </div>
                <button
                  type="button"
                  disabled={deletingCategoryId === cat.id || businessCategories.length <= 1}
                  onClick={() => handleDeleteCategory(cat)}
                  className="min-h-[34px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'iklan' && (
        <VideoAdsManager
          title="Manajemen Iklan Terarah Duluin"
          subtitle="Kelola video & banner iklan (5 slot awal, bisa ditambah hingga 200 slot) berdasarkan kategori usaha, provinsi, kota, atau toko tertentu."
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

      {activeTab === 'hapus' && (
        <section className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#0284C7]" />
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  Versi APK & Update Aplikasi
                </h2>
              </div>
              <p className="text-xs text-[#475569]">
                Versi aplikasi saat ini: <strong>v{CURRENT_APP_VERSION}</strong> (Code {CURRENT_APP_VERSION_CODE}).
              </p>
              <button
                type="button"
                onClick={openAppVersionModal}
                className="min-h-[42px] px-5 py-2 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Atur Versi APK Global</span>
              </button>
            </div>

            <div className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-5 h-5 text-[#059669]" />
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  Backup & Pulihkan Data Pengembang
                </h2>
              </div>
              <p className="text-xs text-[#475569]">
                Cadangkan seluruh daftar toko dan media iklan dari perangkat ini dalam format JSON.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={handleExportDevBackup}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-emerald-200 text-[#047857] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON</span>
                </button>
                <label className="min-h-[42px] px-4 py-2 rounded-full bg-white hover:bg-slate-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#0284C7]" />
                  <span>Import JSON</span>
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

          <div className="rounded-3xl bg-white border border-rose-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-rose-900">
                  Hapus Toko Permanen
                </h2>
                <p className="text-xs text-[#475569]">
                  Menghapus toko akan membersihkan produk, orderan & akun pegawai toko tersebut.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={deleteSearch}
                  onChange={(e) => setDeleteSearch(e.target.value)}
                  placeholder="Cari toko..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-rose-200 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              {deleteFilteredStores.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl bg-rose-50/40 border border-rose-100 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#1E293B]">
                      {s.name} (ID #{s.id})
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {s.city || '-'} · Kasir: {s.userId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(s)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Toko</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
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
                Edit Toko: {editTarget.name}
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
                <label className="block text-xs font-bold mb-1">Nama Toko</label>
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
                  <label className="block text-xs font-bold mb-1">Nama Owner</label>
                  <input
                    type="text"
                    value={editOwnerName}
                    onChange={(e) => setEditOwnerName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Kategori Usaha</label>
                  <select
                    value={editBusinessCategory}
                    onChange={(e) => setEditBusinessCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                  >
                    <option value="">-- Pilih --</option>
                    {businessCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Provinsi</label>
                  <select
                    value={editProvince}
                    onChange={(e) => setEditProvince(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                  >
                    <option value="">-- Pilih Provinsi --</option>
                    {INDONESIA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Kabupaten / Kota</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">User ID Kasir</label>
                  <input
                    type="text"
                    required
                    value={editUserId}
                    onChange={(e) => setEditUserId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Password Kasir Baru</label>
                  <input
                    type="password"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="Kosongkan jika tetap"
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">User ID Owner</label>
                  <input
                    type="text"
                    required
                    value={editOwnerUserId}
                    onChange={(e) => setEditOwnerUserId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Password Owner Baru</label>
                  <input
                    type="password"
                    value={editNewOwnerPassword}
                    onChange={(e) => setEditNewOwnerPassword(e.target.value)}
                    placeholder="Kosongkan jika tetap"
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
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-[#0284C7] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {editSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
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
                Pengaturan Versi APK Duluin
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
                {appVerError}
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
                    <label className="block text-xs font-bold mb-1">Versi Terbaru</label>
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
                    <label className="block text-xs font-bold mb-1">Version Code</label>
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
                  <label className="block text-xs font-bold mb-1">URL Download APK</label>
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
                  <label className="block text-xs font-bold mb-1">Catatan Rilis</label>
                  <textarea
                    rows={3}
                    value={appVerNotes}
                    onChange={(e) => setAppVerNotes(e.target.value)}
                    placeholder="Perbaikan performa & fitur terbaru Duluin..."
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
                  <span>Wajibkan pengguna update ke versi ini</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAppVersionModal(false)}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={appVerSaving}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-[#0284C7] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {appVerSaving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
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
                  Hapus Toko Permanen?
                </h3>
                <p className="text-xs text-[#475569]">
                  Anda akan menghapus <strong>{deleteTarget.name}</strong> (ID #{deleteTarget.id}) secara permanen.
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
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteStore}
                className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
