import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User, WifiOff } from 'lucide-react';
import {
  saveOfflineOwnerVerifier,
  saveOfflineStoreVerifier,
  verifyOfflineOwnerLogin,
  verifyOfflineStoreLogin,
} from '../storage/deviceStoreDb';
import {
  findDevBackupRowByUserId,
  saveOfflineDevVerifier,
  verifyOfflineDevLogin,
} from '../storage/developerDeviceDb';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  ensureCredentialVerifierSyncedInFirestore,
  fetchSalesAccountWithVerifierFromFirestore,
  fetchStoreCredentialVerifierFromFirestore,
  fetchStoreProductsFromFirestore,
  findStoreByLoginUserIdInFirestore,
  isTrialStore,
  upsertStoreInFirestore,
  verifySaltedVerifierHash,
} from '../services/firestoreSync';
import {
  saveOfflineSalesVerifier,
  verifyOfflineSalesLogin,
} from '../storage/salesDeviceDb';
import type { ProductRecord, SalesAccountRecord, StorePublicInfo } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  ABCBlocks3D,
  GlowingMilkBottleIcon,
  PastelPadlockIcon,
  PastelSparkleKeyIcon,
  PeekingBaby3D,
  TeddyBear3D,
  YellowToyCar3D,
} from './MockupIcons';

interface InitialLoginViewProps {
  isOnline: boolean;
  sessionNotice?: string;
  onClearSessionNotice?: () => void;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role?: 'staff' | 'owner' | 'trial',
    token?: string
  ) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
  onSalesLoginSuccess?: (sales: SalesAccountRecord) => void;
}

function buildOfflineTrialStore(): StorePublicInfo {
  const now = new Date();
  const plusOneYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 999901,
    store_id: 999901,
    name: 'Toko Trial Smart Baby',
    userId: 'trial account',
    ownerUserId: 'trial account',
    subscriptionPlan: '12_months',
    subscriptionEndAt: plusOneYear,
    adMode: 'store',
    adPlan: '12_months',
    adEndAt: plusOneYear,
    isActive: true,
    isRegistered: false,
    isTrial: true,
    isSubscriptionValid: true,
    isAdPackageValid: true,
    blockReason: '',
  };
}

function buildOfflineTrialProducts(storeId: number): ProductRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 9901,
      storeId,
      store_id: storeId,
      categorySlug: 'susu-bayi',
      name: 'Lactogen 1 Gold Formula Bayi',
      brand: 'Nestle',
      variant: '0–6 Bulan',
      sizeVolume: '750 g',
      barcode: '8992696410121',
      description: 'Susu formula bayi awal dengan probiotik L. reuteri, zat besi, dan prebiotik FOS/GOS.',
      composition: 'Laktosa, minyak nabati, protein whey, DHA, ARA, L. reuteri, vitamin & mineral.',
      specifications: 'Kemasan kotak 750 gram, usia 0–6 bulan.',
      benefits: 'Membantu memenuhi kebutuhan nutrisi awal si kecil.',
      usageInstructions: 'Larutkan 3 sendok takar ke dalam 90 ml air matang hangat.',
      ageRecommendation: 'Bayi 0–6 bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'GOLD',
      competitorPriceNote: 'Ekonomis di kelas susu bayi 750 g',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 125000,
      discountType: 'percent',
      discountValue: 10,
      storePrice: 112500,
      stockQty: 14,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9902,
      storeId,
      store_id: storeId,
      categorySlug: 'susu-bayi',
      name: 'Morinaga Chil-Mil PHP',
      brand: 'Morinaga',
      variant: '6–12 Bulan',
      sizeVolume: '800 g',
      barcode: '8992802410104',
      description: 'Formula lanjutan dengan protein terhidrolisis parsial untuk bayi sensitif.',
      composition: 'Whey terhidrolisis parsial, laktosa, AA, DHA, prebiotik GOS, nukleotida.',
      specifications: 'Kaleng 800 gram, mudah larut.',
      benefits: 'Ramah pencernaan bayi sensitif dan mendukung tumbuh kembang optimal.',
      usageInstructions: 'Gunakan sendok takar bawaan dengan air matang hangat 70°C.',
      ageRecommendation: 'Bayi 6–12 bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PREMIUM',
      competitorPriceNote: 'Varian sensitif kelas premium',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 285000,
      discountType: 'none',
      discountValue: 0,
      storePrice: 285000,
      stockQty: 9,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9903,
      storeId,
      store_id: storeId,
      categorySlug: 'popok',
      name: 'MamyPoko Royal Soft Pants M42',
      brand: 'MamyPoko',
      variant: 'Celana Size M',
      sizeVolume: '42 pcs',
      barcode: '8993189270019',
      description: 'Popok celana berbahan kapas organik lembut dengan daya serap hingga 12 jam.',
      composition: 'Pulp kayu lembut, lapisan kapas organik, gel penyerap super.',
      specifications: 'Isi 42 lembar, ukuran M (7–12 kg), indikator pipis.',
      benefits: 'Mencegah ruam popok dan menjaga kulit bayi tetap kering semalaman.',
      usageInstructions: 'Ganti popok setiap 4–6 jam atau saat garis indikator berubah warna.',
      ageRecommendation: 'Berat bayi 7–12 kg',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PLATINUM',
      competitorPriceNote: 'Harga menengah untuk popok celana isi 42',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 118000,
      discountType: 'nominal',
      discountValue: 12000,
      storePrice: 106000,
      stockQty: 20,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9904,
      storeId,
      store_id: storeId,
      categorySlug: 'botol-susu',
      name: 'Pigeon Wide Neck PPSU SoftTouch',
      brand: 'Pigeon',
      variant: 'Botol Anti-Kolik',
      sizeVolume: '240 ml',
      barcode: '4902508003490',
      description: 'Botol susu PPSU bebas BPA tahan panas dengan dot silikon peristaltik.',
      composition: 'Polyphenylsulfone (PPSU) Food Grade, dot silikon lembut bebas BPA.',
      specifications: 'Kapasitas 240 ml, tahan sterilisasi hingga 180°C.',
      benefits: 'Mengurangi risiko kolik dan memudahkan transisi menyusui.',
      usageInstructions: 'Cuci dan sterilkan botol serta dot selama 5 menit sebelum pemakaian.',
      ageRecommendation: 'Bayi 3+ bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PLATINUM',
      competitorPriceNote: 'Pilihan utama kategori botol PPSU 240 ml',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 149000,
      discountType: 'none',
      discountValue: 0,
      storePrice: 149000,
      stockQty: 12,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export const InitialLoginView: React.FC<InitialLoginViewProps> = ({
  isOnline,
  sessionNotice = '',
  onClearSessionNotice,
  onStoreLoginSuccess,
  onDeveloperLoginSuccess,
  onSalesLoginSuccess,
}) => {
  const { t, tr } = useI18n();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const syncStoreCloudAfterLogin = async (
    store: StorePublicInfo,
    role: 'staff' | 'owner',
    cleanUserId: string,
    rawPassword: string
  ) => {
    if (!isFirebaseConfigured || isTrialStore(store)) return;
    await upsertStoreInFirestore(store).catch(() => {});
    await ensureCredentialVerifierSyncedInFirestore(store, role, cleanUserId, rawPassword).catch(
      () => {}
    );
    const fsProducts = await fetchStoreProductsFromFirestore(store.id).catch(() => []);
    if (fsProducts.length > 0) {
      await dataRepository.syncProductsSnapshot(store.id, fsProducts).catch(() => {});
    }
  };

  const performLogin = async (rawUserId: string, rawPassword: string, isTrialTrigger = false) => {
    setErrorMsg('');
    onClearSessionNotice?.();

    const cleanUserId = rawUserId.trim();
    if (!cleanUserId || !rawPassword) {
      setErrorMsg(t('login.errMissingCreds'));
      return;
    }

    if (isTrialTrigger) {
      setTrialLoading(true);
    } else {
      setLoading(true);
    }

    try {
      if (isOnline) {
        try {
          let res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: cleanUserId, password: rawPassword }),
          });
          let data = await res.json();

          if (
            !res.ok &&
            data?.code === 'USER_NOT_FOUND' &&
            cleanUserId !== '280308' &&
            cleanUserId.toLowerCase() !== 'trial account'
          ) {
            const devBackupRow = await findDevBackupRowByUserId(cleanUserId);
            if (devBackupRow) {
              res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  userId: cleanUserId,
                  password: rawPassword,
                  deviceBackupRow: devBackupRow,
                }),
              });
              data = await res.json();
            } else {
              const offlineStaffCheck = await verifyOfflineStoreLogin(cleanUserId, rawPassword).catch(
                () => ({
                  ok: false,
                  store: undefined,
                })
              );
              const offlineOwnerCheck =
                offlineStaffCheck.ok
                  ? { ok: false, store: undefined }
                  : await verifyOfflineOwnerLogin(cleanUserId, rawPassword).catch(() => ({
                      ok: false,
                      store: undefined,
                    }));
              const matchedStore = offlineStaffCheck.store || offlineOwnerCheck.store;
              if ((offlineStaffCheck.ok || offlineOwnerCheck.ok) && matchedStore) {
                res = await fetch('/api/auth/login', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId: cleanUserId,
                    password: rawPassword,
                    deviceStoreInfo: matchedStore,
                  }),
                });
                data = await res.json();
              }
            }
          }

          if (
            !res.ok &&
            (data?.code === 'USER_NOT_FOUND' || data?.code === 'AUTH_FAILED') &&
            isFirebaseConfigured &&
            cleanUserId !== '280308' &&
            cleanUserId.toLowerCase() !== 'trial account'
          ) {
            const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUserId);
            if (fsMatch && !isTrialStore(fsMatch.store)) {
              const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
                fsMatch.store.id,
                fsMatch.matchedRole
              );
              if (fsVerifier && (await verifySaltedVerifierHash(rawPassword, fsVerifier))) {
                if (!fsMatch.store.isActive || !fsMatch.store.isSubscriptionValid) {
                  throw new Error(
                    fsMatch.store.blockReason ||
                      'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.'
                  );
                }

                if (data?.code === 'USER_NOT_FOUND') {
                  try {
                    const retryRes = await fetch('/api/auth/login', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        userId: cleanUserId,
                        password: rawPassword,
                        deviceStoreInfo: fsMatch.store,
                      }),
                    });
                    if (retryRes.ok) {
                      res = retryRes;
                      data = await retryRes.json();
                    }
                  } catch {
                    // Proceed with Firestore-verified session below
                  }
                }

                if (!res.ok) {
                  const boundStore = await dataRepository.bindActiveStore(fsMatch.store, {
                    seedFromServerIfEmpty: false,
                  });
                  const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(
                    () => []
                  );
                  if (fsProducts.length > 0) {
                    await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(
                      () => {}
                    );
                  }
                  if (fsMatch.matchedRole === 'owner') {
                    await saveOfflineOwnerVerifier(boundStore, cleanUserId, rawPassword);
                  } else {
                    await saveOfflineStoreVerifier(boundStore, rawPassword);
                  }
                  setPassword('');
                  onStoreLoginSuccess(
                    boundStore,
                    fsMatch.matchedRole,
                    fsMatch.matchedRole === 'owner' ? 'offline-owner' : 'offline-staff'
                  );
                  return;
                }
              }
            }

            const fsSales = await fetchSalesAccountWithVerifierFromFirestore(cleanUserId);
            if (fsSales && (await verifySaltedVerifierHash(rawPassword, fsSales.verifier))) {
              if (!fsSales.account.isActive) {
                throw new Error('Akun Sales Anda sedang dinonaktifkan oleh Pengembang.');
              }
              await saveOfflineSalesVerifier(fsSales.account, rawPassword).catch(() => {});
              setPassword('');
              onSalesLoginSuccess?.(fsSales.account);
              return;
            }
          }

          if (!res.ok) {
            throw new Error(data.error || 'User ID atau password salah.');
          }

          if (data.role === 'developer' && data.token) {
            await saveOfflineDevVerifier(rawPassword).catch(() => {});
            setPassword('');
            onDeveloperLoginSuccess(String(data.token));
            return;
          }

          if (data.role === 'trial' && data.store) {
            const trialStore = data.store as StorePublicInfo;
            const boundStore = await dataRepository.bindActiveStore(trialStore, {
              seedFromServerIfEmpty: true,
            });
            setPassword('');
            onStoreLoginSuccess(boundStore, 'trial', String(data.token || ''));
            return;
          }

          if (data.role === 'staff' && data.store) {
            const store = data.store as StorePublicInfo;
            const boundStore = await dataRepository.bindActiveStore(store, {
              seedFromServerIfEmpty: true,
            });
            await saveOfflineStoreVerifier(boundStore, rawPassword);
            await syncStoreCloudAfterLogin(boundStore, 'staff', cleanUserId, rawPassword);
            setPassword('');
            onStoreLoginSuccess(boundStore, 'staff', String(data.token || ''));
            return;
          }

          if (data.role === 'owner' && data.store) {
            const store = data.store as StorePublicInfo;
            const boundStore = await dataRepository.bindActiveStore(store, {
              seedFromServerIfEmpty: true,
            });
            await saveOfflineOwnerVerifier(boundStore, cleanUserId, rawPassword);
            await syncStoreCloudAfterLogin(boundStore, 'owner', cleanUserId, rawPassword);
            setPassword('');
            onStoreLoginSuccess(boundStore, 'owner', String(data.token || ''));
            return;
          }

          throw new Error('Respons login tidak valid.');
        } catch (err: any) {
          const isNetworkErr =
            err instanceof TypeError ||
            String(err?.message || '')
              .toLowerCase()
              .includes('fetch');
          if (!isNetworkErr) {
            throw err;
          }
        }
      }

      // Offline fallback for Trial Account
      if (cleanUserId.toLowerCase() === 'trial account' && rawPassword === '1111') {
        const offlineTrialStore = buildOfflineTrialStore();
        const boundStore = await dataRepository.bindActiveStore(offlineTrialStore, {
          seedFromServerIfEmpty: false,
        });
        const existing = await dataRepository.listProducts(boundStore.id, {
          includeInactive: true,
        });
        if (existing.length === 0) {
          await dataRepository.syncProductsSnapshot(
            boundStore.id,
            buildOfflineTrialProducts(boundStore.id)
          );
        }
        setPassword('');
        onStoreLoginSuccess(boundStore, 'trial', 'offline-trial');
        return;
      }

      // Offline fallback for Developer account (only on devices where Developer has logged in)
      if (cleanUserId === '280308') {
        const offlineDev = await verifyOfflineDevLogin(cleanUserId, rawPassword);
        if (!offlineDev.ok) {
          throw new Error(offlineDev.error || 'Gagal masuk akun Pengembang dalam mode offline.');
        }
        setPassword('');
        onDeveloperLoginSuccess('offline-dev');
        return;
      }

      // Offline / unreachable server fallback using device-stored salted PBKDF2 verifier
      const offlineResult = await verifyOfflineStoreLogin(cleanUserId, rawPassword);
      if (offlineResult.ok && offlineResult.store) {
        setPassword('');
        onStoreLoginSuccess(offlineResult.store, 'staff', 'offline-staff');
        return;
      }

      const offlineOwnerResult = await verifyOfflineOwnerLogin(cleanUserId, rawPassword);
      if (offlineOwnerResult.ok && offlineOwnerResult.store) {
        setPassword('');
        onStoreLoginSuccess(offlineOwnerResult.store, 'owner', 'offline-owner');
        return;
      }

      const offlineSalesResult = await verifyOfflineSalesLogin(cleanUserId, rawPassword);
      if (offlineSalesResult.ok && offlineSalesResult.account) {
        setPassword('');
        onSalesLoginSuccess?.(offlineSalesResult.account);
        return;
      }

      throw new Error(
        offlineResult.error ||
          offlineOwnerResult.error ||
          offlineSalesResult.error ||
          'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.'
      );
    } catch (err: any) {
      setErrorMsg(tr(err?.message || 'User ID atau password tidak sesuai.'));
    } finally {
      setLoading(false);
      setTrialLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(userId, password, false);
  };

  const handleTrialLogin = async () => {
    if (loading || trialLoading) return;
    setUserId('trial account');
    setPassword('1111');
    await performLogin('trial account', '1111', true);
  };

  const isBusy = loading || trialLoading;

  return (
    <main className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center px-3.5 pt-16 pb-6 sm:px-6 sm:pt-14 sm:pb-10 lg:px-8 overflow-x-clip">
      {/* Multi-Language Switcher anchored cleanly at top-right corner */}
      <div className="absolute top-3.5 right-3.5 sm:top-6 sm:right-6 z-30">
        <LanguageSwitcher />
      </div>

      <div className="relative z-10 w-full max-w-[430px] sm:max-w-[460px] 2xl:max-w-[520px] flex flex-col items-stretch">
        {/* Top Hero Lockup directly over the soft Baby Pastel backdrop */}
        <div className="relative px-1.5 sm:px-2 pt-2 pb-7 sm:pb-8 flex items-end justify-between gap-2 animate-pastel-enter stagger-1">
          <div className="relative z-20 max-w-[65%] sm:max-w-[68%]">
            <div className="-ml-1 -mb-1">
              <GlowingMilkBottleIcon className="w-14 h-12 sm:w-20 sm:h-16 2xl:w-24 2xl:h-20" />
            </div>
            <h1 className="font-display text-[1.8rem] sm:text-[2.45rem] 2xl:text-[2.85rem] font-black tracking-tight leading-[1.06] text-[#1E293B]">
              Smart Baby
              <span className="block bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#059669] bg-clip-text text-transparent">
                Assistant
              </span>
            </h1>
            <p className="text-xs sm:text-sm 2xl:text-base font-semibold text-[#475569] mt-2 leading-snug max-w-[260px]">
              {t('login.heroSub')}
            </p>
          </div>
        </div>

        {/* Clean Floating White Rounded-3xl Login Card + 3D Baby Peeking Over Top-Right Edge */}
        <div className="relative w-full animate-pastel-enter stagger-2">
          <PeekingBaby3D className="absolute -top-[94px] sm:-top-[116px] 2xl:-top-[126px] right-0 sm:right-1 w-[138px] h-[122px] sm:w-[172px] sm:h-[152px] 2xl:w-[190px] 2xl:h-[168px] z-20 pointer-events-none select-none" />

          <div className="relative z-10 w-full bg-white/95 backdrop-blur-xs rounded-3xl border border-sky-200/80 shadow-[0_20px_50px_rgba(148,163,184,0.22)] p-5 sm:p-8 2xl:p-10 space-y-5">
            {!isOnline && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{t('login.offlineNotice')}</span>
              </div>
            )}

            {sessionNotice && (
              <div
                role="status"
                className="p-3.5 rounded-2xl bg-[#F0F9FF] border border-sky-200 text-[#1E293B] text-xs sm:text-sm font-medium"
              >
                {tr(sessionNotice)}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium"
              >
                {tr(errorMsg)}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="startup-userid"
                  className="inline-flex items-center gap-2 text-sm sm:text-[15px] font-extrabold text-[#1E293B] mb-2 ml-1"
                >
                  <User className="w-4.5 h-4.5 text-[#0284C7]" aria-hidden="true" />
                  <span>{t('login.userIdLabel')}</span>
                </label>
                <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white focus-within:ring-4 focus-within:ring-sky-200/50 transition-all">
                  <input
                    id="startup-userid"
                    type="text"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder={t('login.userIdPlaceholder')}
                    autoComplete="off"
                    autoCapitalize="none"
                    className="w-full min-h-[50px] px-5 py-2.5 rounded-full bg-transparent text-[#1E293B] placeholder:text-slate-400 font-sans text-sm sm:text-[15px] focus:outline-none focus-visible:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="startup-password"
                  className="inline-flex items-center gap-2 text-sm sm:text-[15px] font-extrabold text-[#1E293B] mb-2 ml-1"
                >
                  <Lock className="w-4.5 h-4.5 text-[#059669]" aria-hidden="true" />
                  <span>{t('login.passwordLabel')}</span>
                </label>
                <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white focus-within:ring-4 focus-within:ring-sky-200/50 transition-all">
                  <PastelPadlockIcon className="w-5 h-5 absolute left-4 pointer-events-none" />
                  <input
                    id="startup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('login.passwordPlaceholder')}
                    autoComplete="current-password"
                    className="w-full min-h-[50px] pl-11 pr-12 py-2.5 rounded-full bg-transparent text-[#1E293B] placeholder:text-slate-400 text-sm sm:text-[15px] focus:outline-none focus-visible:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full hover:bg-sky-100/70 flex items-center justify-center text-[#1E293B] cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="btn-pastel-spring btn-pastel-shimmer w-full min-h-[52px] sm:min-h-[54px] 2xl:min-h-[60px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border border-sky-300 font-display font-extrabold text-base sm:text-lg 2xl:text-xl inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-[0_12px_28px_rgba(125,211,252,0.34)]"
                >
                  <LogIn className="w-5 h-5 shrink-0" />
                  <span>{loading ? t('login.verifying') : t('login.submitBtn')}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleTrialLogin}
                  className="btn-pastel-spring w-full min-h-[50px] sm:min-h-[52px] 2xl:min-h-[56px] px-6 py-3 rounded-full bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-amber-200 text-[#1E293B] font-display font-extrabold text-base 2xl:text-lg inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-[0_6px_18px_rgba(253,230,138,0.28)]"
                >
                  <PastelSparkleKeyIcon className="w-6 h-6 shrink-0" />
                  <span>{trialLoading ? t('login.trialLoading') : t('login.trialBtn')}</span>
                </button>
              </div>
            </form>

            <p className="pt-1 text-xs sm:text-[13px] 2xl:text-sm text-[#475569] text-center leading-relaxed px-1 sm:px-2">
              {t('login.footerHint')}
            </p>
          </div>
        </div>

        {/* Bottom 3D Nursery Toy Showcase (Teddy Bear, ABC Blocks, Yellow Toy Car) */}
        <div
          className="relative -mt-4 pt-2 px-1 flex items-end justify-between gap-2 pointer-events-none select-none z-20 animate-pastel-enter stagger-3"
          aria-hidden="true"
        >
          <TeddyBear3D className="w-20 h-20 sm:w-28 sm:h-28 drop-shadow-[0_8px_16px_rgba(148,163,184,0.28)] animate-baby-float-a" />
          <ABCBlocks3D className="w-18 h-14 sm:w-24 sm:h-20 mb-1 drop-shadow-[0_8px_16px_rgba(148,163,184,0.28)]" />
          <YellowToyCar3D className="w-20 h-14 sm:w-26 sm:h-18 mb-1 drop-shadow-[0_8px_16px_rgba(148,163,184,0.28)] animate-baby-float-c" />
        </div>
      </div>
    </main>
  );
};
