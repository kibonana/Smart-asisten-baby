import React, { useState } from 'react';
import { Eye, EyeOff, LogIn, User, WifiOff } from 'lucide-react';
import {
  bindDeviceToStore,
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
import type { StorePublicInfo } from '../types';
import {
  LoginBabyFaceIcon,
  LoginCornerDecorations,
  LoginFooterFlorals,
  PastelPadlockIcon,
} from './MockupIcons';

interface InitialLoginViewProps {
  isOnline: boolean;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role?: 'staff' | 'owner',
    token?: string
  ) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
}

export const InitialLoginView: React.FC<InitialLoginViewProps> = ({
  isOnline,
  onStoreLoginSuccess,
  onDeveloperLoginSuccess,
}) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUserId = userId.trim();
    if (!cleanUserId || !password) {
      setErrorMsg('User ID dan password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      if (isOnline) {
        try {
          let res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: cleanUserId, password }),
          });
          let data = await res.json();

          // If server does not have this User ID yet (e.g. fresh server restart before Developer sync),
          // check whether this browser's Developer DB or Device DB holds the registered store record
          if (!res.ok && data?.code === 'USER_NOT_FOUND' && cleanUserId !== '280308') {
            const devBackupRow = await findDevBackupRowByUserId(cleanUserId);
            if (devBackupRow) {
              res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: cleanUserId, password, deviceBackupRow: devBackupRow }),
              });
              data = await res.json();
            } else {
              const offlineStaffCheck = await verifyOfflineStoreLogin(cleanUserId, password).catch(
                () => ({
                  ok: false,
                  store: undefined,
                })
              );
              const offlineOwnerCheck =
                offlineStaffCheck.ok
                  ? { ok: false, store: undefined }
                  : await verifyOfflineOwnerLogin(cleanUserId, password).catch(() => ({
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
                    password,
                    deviceStoreInfo: matchedStore,
                  }),
                });
                data = await res.json();
              }
            }
          }

          if (!res.ok) {
            throw new Error(data.error || 'User ID atau password salah.');
          }

          if (data.role === 'developer' && data.token) {
            await saveOfflineDevVerifier(password).catch(() => {});
            setPassword('');
            onDeveloperLoginSuccess(String(data.token));
            return;
          }

          if (data.role === 'staff' && data.store) {
            const store = data.store as StorePublicInfo;
            const boundStore = await bindDeviceToStore(store, { seedFromServerIfEmpty: true });
            await saveOfflineStoreVerifier(boundStore, password);
            setPassword('');
            onStoreLoginSuccess(boundStore, 'staff', String(data.token || ''));
            return;
          }

          if (data.role === 'owner' && data.store) {
            const store = data.store as StorePublicInfo;
            const boundStore = await bindDeviceToStore(store, { seedFromServerIfEmpty: true });
            await saveOfflineOwnerVerifier(boundStore, cleanUserId, password);
            setPassword('');
            onStoreLoginSuccess(boundStore, 'owner', String(data.token || ''));
            return;
          }

          throw new Error('Respons login tidak valid.');
        } catch (err: any) {
          // Only fall back to offline verifier if this is a network/fetch error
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

      // Offline fallback for Developer account (only on devices where Developer has logged in)
      if (cleanUserId === '280308') {
        const offlineDev = await verifyOfflineDevLogin(cleanUserId, password);
        if (!offlineDev.ok) {
          throw new Error(offlineDev.error || 'Gagal masuk akun Pengembang dalam mode offline.');
        }
        setPassword('');
        onDeveloperLoginSuccess('offline-dev');
        return;
      }

      // Offline / unreachable server fallback using device-stored salted PBKDF2 verifier
      const offlineResult = await verifyOfflineStoreLogin(cleanUserId, password);
      if (offlineResult.ok && offlineResult.store) {
        setPassword('');
        onStoreLoginSuccess(offlineResult.store, 'staff', 'offline-staff');
        return;
      }

      const offlineOwnerResult = await verifyOfflineOwnerLogin(cleanUserId, password);
      if (offlineOwnerResult.ok && offlineOwnerResult.store) {
        setPassword('');
        onStoreLoginSuccess(offlineOwnerResult.store, 'owner', 'offline-owner');
        return;
      }

      throw new Error(
        offlineResult.error ||
          offlineOwnerResult.error ||
          'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'User ID atau password tidak sesuai.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen w-full flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8 overflow-x-clip">
      {/* Subtle sky clouds & bottom pastel toy car accents framing the login canvas */}
      <div className="pointer-events-none select-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <svg
          viewBox="0 0 180 86"
          className="hidden sm:block absolute top-[4%] left-[4%] w-36 md:w-44 opacity-90 animate-baby-cloud"
        >
          <path
            d="M36 68h104c16 0 28-10 28-23 0-12-10-21-24-23-5-12-18-20-34-20-15 0-28 8-33 19-3-1-7-2-11-2-15 0-28 10-28 23 0 1.4.2 2.8.5 4C19 47 10 55 10 66c0 1.2 12 2 26 2z"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="#CBE6FA"
            strokeWidth="2"
          />
        </svg>

        <svg
          viewBox="0 0 140 70"
          className="hidden sm:block absolute top-[8%] right-[8%] w-28 md:w-36 opacity-85 animate-baby-cloud"
          style={{ animationDelay: '-6s' }}
        >
          <path
            d="M28 56h82c12 0 22-8 22-18 0-9-8-17-19-18-4-10-14-16-27-16-12 0-22 6-26 15-3-1-6-1.5-9-1.5-12 0-22 8-22 18.5 0 1 .1 2 .3 3C16 40 9 46.5 9 54.5c0 .8 9 1.5 19 1.5z"
            fill="#FFFFFF"
            fillOpacity="0.9"
            stroke="#CBE6FA"
            strokeWidth="1.8"
          />
        </svg>

        {/* Bottom pastel toy car accents */}
        <svg
          viewBox="0 0 68 44"
          className="absolute bottom-3 left-[6%] sm:left-[12%] w-14 sm:w-16 opacity-85 animate-baby-float-a"
        >
          <path d="M13 26l6-13c2-3.5 6-6 12-6h10c6 0 10 2.5 12 6l6 13z" fill="#FFB8C4" stroke="#75535B" strokeWidth="2" strokeLinejoin="round" />
          <rect x="6" y="23" width="56" height="12" rx="5.5" fill="#FFA6B5" stroke="#75535B" strokeWidth="2" />
          <rect x="21" y="12" width="12" height="9.5" rx="2.5" fill="#ECF7FF" stroke="#75535B" strokeWidth="1.5" />
          <rect x="36" y="12" width="12" height="9.5" rx="2.5" fill="#ECF7FF" stroke="#75535B" strokeWidth="1.5" />
          <circle cx="19" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
          <circle cx="19" cy="36" r="2.2" fill="#E2E8F0" />
          <circle cx="49" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
          <circle cx="49" cy="36" r="2.2" fill="#E2E8F0" />
        </svg>

        <svg
          viewBox="0 0 68 44"
          className="absolute bottom-3 right-[6%] sm:right-[12%] w-14 sm:w-16 opacity-85 animate-baby-float-c"
          style={{ animationDelay: '-2.5s' }}
        >
          <path d="M13 26l6-13c2-3.5 6-6 12-6h10c6 0 10 2.5 12 6l6 13z" fill="#FFE38A" stroke="#6E5A3E" strokeWidth="2" strokeLinejoin="round" />
          <rect x="6" y="23" width="56" height="12" rx="5.5" fill="#FFD86B" stroke="#6E5A3E" strokeWidth="2" />
          <rect x="21" y="12" width="12" height="9.5" rx="2.5" fill="#E8F6FF" stroke="#6E5A3E" strokeWidth="1.5" />
          <rect x="36" y="12" width="12" height="9.5" rx="2.5" fill="#E8F6FF" stroke="#6E5A3E" strokeWidth="1.5" />
          <circle cx="19" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
          <circle cx="19" cy="36" r="2.2" fill="#E2E8F0" />
          <circle cx="49" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
          <circle cx="49" cy="36" r="2.2" fill="#E2E8F0" />
        </svg>
      </div>

      {/* Main Baby-Themed Login Card Shell */}
      <div className="relative w-full max-w-[420px] sm:max-w-md my-4">
        <LoginCornerDecorations />

        <div className="relative z-10 w-full bg-white/95 backdrop-blur-md rounded-[36px] border-2 border-white shadow-[0_18px_46px_rgba(110,165,220,0.24)] overflow-hidden">
          {/* Pastel Sky-Blue Header with Cheerful Baby Avatar */}
          <div className="relative bg-gradient-to-br from-[#D6EEFF] via-[#DCEEFF] to-[#C8E7FF] px-5 sm:px-7 py-6 sm:py-7 border-b border-[#CBE4FA]/80 flex items-center gap-4">
            <LoginBabyFaceIcon className="w-16 h-16 sm:w-18 sm:h-18 shrink-0 drop-shadow-xs" />
            <div className="min-w-0 pr-2">
              <h1
                className="font-display text-xl sm:text-2xl font-extrabold text-[#15253B] tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Smart Baby Assistant
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#2C3E55] mt-1 leading-snug">
                Masuk untuk membuka aplikasi toko Anda
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 pt-6 sm:pt-7 space-y-5 bg-gradient-to-b from-white via-white to-[#FFFDFB]">
            {!isOnline && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Perangkat sedang <strong>offline</strong>. Anda tetap bisa masuk menggunakan User
                  ID &amp; Password toko atau Owner yang tersimpan di perangkat ini.
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="startup-userid"
                  className="block text-xs sm:text-sm font-bold text-[#1D2D44] mb-1.5 ml-1"
                >
                  User ID
                </label>
                <div className="relative flex items-center rounded-[22px] bg-white border-2 border-[#B7D7F6] shadow-[0_3px_10px_rgba(140,185,235,0.12)] focus-within:border-[#6EA8F5] focus-within:ring-4 focus-within:ring-[#B7D7F6]/40 transition-all">
                  <User
                    className="w-5 h-5 text-[#6A8CC7] absolute left-4 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="startup-userid"
                    type="text"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="Masukkan User ID"
                    autoComplete="off"
                    autoCapitalize="none"
                    className="w-full min-h-[50px] pl-12 pr-4 py-2.5 rounded-[20px] bg-transparent text-slate-900 placeholder:text-slate-500 font-sans text-sm sm:text-[15px] focus:outline-none focus-visible:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="startup-password"
                  className="block text-xs sm:text-sm font-bold text-[#1D2D44] mb-1.5 ml-1"
                >
                  Password
                </label>
                <div className="relative flex items-center rounded-[22px] bg-white border-2 border-[#F5CFC7] shadow-[0_3px_10px_rgba(235,175,165,0.12)] focus-within:border-[#EB9F91] focus-within:ring-4 focus-within:ring-[#F5CFC7]/40 transition-all">
                  <PastelPadlockIcon className="w-5 h-5 absolute left-4 pointer-events-none" />
                  <input
                    id="startup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan Password"
                    autoComplete="current-password"
                    className="w-full min-h-[50px] pl-12 pr-12 py-2.5 rounded-[20px] bg-transparent text-slate-900 placeholder:text-slate-500 text-sm sm:text-[15px] focus:outline-none focus-visible:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Tampilkan atau sembunyikan password"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-600 cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[54px] px-6 py-3 rounded-full bg-gradient-to-b from-[#7AA5FA] via-[#638FF2] to-[#4F7BE8] hover:from-[#6B99F8] hover:via-[#5684EE] hover:to-[#4370DF] active:scale-[0.985] text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2.5 transition-all duration-150 cursor-pointer disabled:opacity-60 shadow-[0_10px_22px_rgba(95,138,242,0.34),inset_0_2px_0_rgba(255,255,255,0.45)]"
                >
                  <LogIn className="w-5 h-5 shrink-0" />
                  <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
                </button>
              </div>
            </form>

            <div className="pt-1 space-y-1">
              <p className="text-xs sm:text-[13px] text-[#3B4B5E] text-center leading-relaxed px-2">
                Gunakan User ID dan Password menu Pegawai Toko atau akun Menu Owner dari pengembang.
              </p>
              <LoginFooterFlorals />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
