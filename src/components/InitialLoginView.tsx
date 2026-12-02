import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User, WifiOff } from 'lucide-react';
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
import { BabyMascotLogo } from './MockupIcons';

interface InitialLoginViewProps {
  isOnline: boolean;
  lastBoundStoreName?: string | null;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role?: 'staff' | 'owner',
    token?: string
  ) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
}

export const InitialLoginView: React.FC<InitialLoginViewProps> = ({
  isOnline,
  lastBoundStoreName,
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
    <main className="min-h-screen w-full flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-sm rounded-3xl border border-sky-200/80 shadow-xl overflow-hidden">
        <div className="bg-gradient-to-br from-[#0F2744] via-[#133A63] to-[#0F4C81] text-white px-6 py-7 flex items-center gap-4">
          <BabyMascotLogo className="w-14 h-14 shrink-0 drop-shadow-sm" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight">
              Smart Baby Assistant
            </h1>
            <p className="text-xs sm:text-sm text-sky-200 mt-1">
              Masuk untuk membuka aplikasi toko Anda
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {!isOnline && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Perangkat sedang <strong>offline</strong>. Anda tetap bisa masuk menggunakan User ID
                &amp; Password toko atau Owner yang tersimpan di perangkat ini.
              </span>
            </div>
          )}

          {lastBoundStoreName && (
            <div className="px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-100 text-xs text-[#0F4C81]">
              Data terakhir tersimpan aman di perangkat untuk:{' '}
              <strong className="font-semibold">{lastBoundStoreName}</strong>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="startup-userid"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                User ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="startup-userid"
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Masukkan User ID"
                  autoComplete="off"
                  autoCapitalize="none"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]/30 focus:border-[#1D63DC]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="startup-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="startup-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan Password"
                  autoComplete="current-password"
                  className="w-full min-h-[48px] pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]/30 focus:border-[#1D63DC]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Tampilkan atau sembunyikan password"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
            </button>
          </form>

          <p className="text-xs text-slate-500 text-center leading-relaxed pt-1">
            Gunakan User ID dan Password menu Pegawai Toko atau akun Menu Owner dari pengembang.
          </p>
        </div>
      </div>
    </main>
  );
};
