import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Phone,
  Shield,
  ShoppingBag,
  Store,
  User,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import {
  authenticateDeveloperAccount,
  authenticateUnifiedLogin,
  registerConsumerAccount,
  toFriendlyAuthError,
} from '../services/authService';
import type { ConsumerAccount, StorePublicInfo, StoreStaffAccount } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark, PastelPadlockIcon } from './MockupIcons';
import { StoreRegistrationForm } from './StoreRegistrationForm';

interface InitialLoginViewProps {
  isOnline: boolean;
  sessionNotice?: string;
  onClearSessionNotice?: () => void;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role: 'staff' | 'owner',
    token: string,
    staffAccount?: StoreStaffAccount
  ) => void;
  onConsumerLoginSuccess: (consumer: ConsumerAccount, token: string) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
}

type RolePortalMode = 'home' | 'consumer' | 'store';
type AuthSubTab = 'login' | 'register';

export const InitialLoginView: React.FC<InitialLoginViewProps> = ({
  isOnline,
  sessionNotice = '',
  onClearSessionNotice,
  onStoreLoginSuccess,
  onConsumerLoginSuccess,
  onDeveloperLoginSuccess,
}) => {
  const { tr } = useI18n();
  const [roleMode, setRoleMode] = useState<RolePortalMode>('home');
  const [subTab, setSubTab] = useState<AuthSubTab>('login');

  // Shared Login state (supports Konsumen, Owner, Pegawai Toko, or Pengembang ID '280308')
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Consumer Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUserId, setRegUserId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  // Developer Modal state
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [devPassword, setDevPassword] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchRoleMode = (nextMode: RolePortalMode) => {
    setRoleMode(nextMode);
    setSubTab('login');
    setErrorMsg('');
    setLoginUserId('');
    setLoginPassword('');
    onClearSessionNotice?.();
  };

  const handleUnifiedLoginSubmit = async (
    e: React.FormEvent,
    context: 'consumer' | 'store'
  ) => {
    e.preventDefault();
    setErrorMsg('');
    onClearSessionNotice?.();

    const cleanUid = loginUserId.trim();
    if (!cleanUid || !loginPassword) {
      setErrorMsg('User ID dan password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const result = await authenticateUnifiedLogin({
        userId: cleanUid,
        password: loginPassword,
        isOnline,
        context,
      });
      setLoginPassword('');
      if (result.role === 'developer') {
        onDeveloperLoginSuccess(result.token);
      } else if (result.role === 'consumer') {
        onConsumerLoginSuccess(result.consumer, result.token);
      } else {
        onStoreLoginSuccess(result.store, result.role, result.token, result.staffAccount);
      }
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, 'User ID atau password tidak sesuai.'));
    } finally {
      setLoading(false);
    }
  };

  const handleConsumerRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    onClearSessionNotice?.();

    if (!regName.trim() || !regPhone.trim() || regUserId.trim().length < 2 || regPassword.length < 4) {
      setErrorMsg('Nama, No. HP, User ID (min 2 karakter), dan Password (min 4 karakter) wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const { consumer, token } = await registerConsumerAccount({
        name: regName.trim(),
        phone: regPhone.trim(),
        userId: regUserId.trim(),
        password: regPassword,
        isOnline,
      });
      setRegPassword('');
      onConsumerLoginSuccess(consumer, token);
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, 'Gagal mendaftarkan akun konsumen.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeveloperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevError('');
    if (!devPassword.trim()) {
      setDevError('Masukkan password Pengembang.');
      return;
    }
    setDevLoading(true);
    try {
      const { token } = await authenticateDeveloperAccount(devPassword, isOnline, '/api/auth/login');
      setDevPassword('');
      setDevModalOpen(false);
      onDeveloperLoginSuccess(token);
    } catch (err) {
      setDevError(toFriendlyAuthError(err, 'Password Pengembang salah.'));
    } finally {
      setDevLoading(false);
    }
  };

  return (
    <main className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center px-3.5 pt-16 pb-12 sm:px-6 sm:pt-14 sm:pb-14 lg:px-8 overflow-x-clip">
      {/* Top-right Language Switcher */}
      <div className="absolute top-3.5 right-3.5 sm:top-6 sm:right-6 z-30">
        <LanguageSwitcher />
      </div>

      <div
        className={`relative z-10 w-full flex flex-col items-stretch space-y-5 ${
          roleMode === 'store' && subTab === 'register'
            ? 'max-w-2xl'
            : roleMode === 'home'
              ? 'max-w-2xl'
              : 'max-w-[460px]'
        }`}
      >
        {/* Official Duluin Brand Lockup */}
        <header className="text-center space-y-2.5 animate-pastel-enter stagger-1">
          <div className="flex justify-center">
            <DuluinLogoMark className="w-16 h-16 sm:w-20 sm:h-20 shadow-[0_14px_32px_rgba(2,132,199,0.22)] rounded-2xl" />
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-[#1E293B]">
            <span className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#0D9488] bg-clip-text text-transparent">
              Duluin
            </span>
          </h1>
          <p className="text-sm sm:text-base font-semibold text-[#475569]">
            Jalur prioritas belanja harian mu
          </p>
        </header>

        {/* Global Notices */}
        {!isOnline && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>Perangkat sedang offline. Hanya akun yang pernah login di perangkat ini yang dapat masuk.</span>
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

        {/* HOME CHOICE: KONSUMEN VS TOKO */}
        {roleMode === 'home' && (
          <section className="space-y-4 animate-pastel-enter stagger-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => switchRoleMode('consumer')}
                className="group text-left bg-white/95 hover:bg-[#F0F9FF] rounded-3xl border border-sky-200 hover:border-[#38BDF8] p-6 sm:p-7 shadow-[0_18px_44px_rgba(148,163,184,0.18)] flex flex-col justify-between gap-5 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring"
              >
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#BAE6FD] to-[#7DD3FC] text-[#0369A1] flex items-center justify-center shadow-xs">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#1E293B]">
                      Konsumen
                    </h2>
                    <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                      Belanja kebutuhan harian dari toko terdekat atau cari toko pilihan Anda tanpa biaya tambahan.
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-sky-100 flex items-center justify-between text-sm font-extrabold text-[#0284C7]">
                  <span>Masuk / Daftar Konsumen</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => switchRoleMode('store')}
                className="group text-left bg-white/95 hover:bg-[#ECFDF5]/60 rounded-3xl border border-emerald-200 hover:border-emerald-400 p-6 sm:p-7 shadow-[0_18px_44px_rgba(148,163,184,0.18)] flex flex-col justify-between gap-5 transition-all cursor-pointer hover:-translate-y-0.5 btn-pastel-spring"
              >
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#A7F3D0] to-[#6EE7B7] text-[#065F46] flex items-center justify-center shadow-xs">
                    <Store className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl font-extrabold text-[#1E293B]">
                        Toko
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold">
                        100% Gratis
                      </span>
                    </div>
                    <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                      Kelola katalog, terima pesanan, atur cabang, serta akun pegawai toko dengan mudah.
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-emerald-100 flex items-center justify-between text-sm font-extrabold text-emerald-700">
                  <span>Masuk / Daftar Toko Gratis</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            </div>

            {/* Subtle Developer Access */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setDevError('');
                  setDevPassword('');
                  setDevModalOpen(true);
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/80 hover:bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-[#1E293B] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Masuk Pengembang</span>
              </button>
            </div>
          </section>
        )}

        {/* KONSUMEN LOGIN / REGISTER CARD */}
        {roleMode === 'consumer' && (
          <section className="bg-white/95 backdrop-blur-xs rounded-3xl border border-sky-200/80 shadow-[0_20px_50px_rgba(148,163,184,0.22)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="text-xs font-extrabold text-[#0369A1] bg-[#E0F2FE] px-3 py-1 rounded-full">
                Portal Konsumen
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F1F5F9] border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-[#0369A1] shadow-xs'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('register');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-[#0369A1] shadow-xs'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Register Gratis
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
              >
                {tr(errorMsg)}
              </div>
            )}

            {subTab === 'login' ? (
              <form
                onSubmit={(e) => void handleUnifiedLoginSubmit(e, 'consumer')}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="consumer-login-uid"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1.5 ml-1"
                  >
                    User ID
                  </label>
                  <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#0284C7] absolute left-4 pointer-events-none" />
                    <input
                      id="consumer-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder="Masukkan User ID Anda"
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[48px] pl-11 pr-5 py-2.5 rounded-full bg-transparent text-[#1E293B] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-login-pass"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1.5 ml-1"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white transition-all">
                    <PastelPadlockIcon className="w-4.5 h-4.5 absolute left-4 pointer-events-none" />
                    <input
                      id="consumer-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-full bg-transparent text-[#1E293B] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-full hover:bg-sky-100/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border border-sky-300 font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(56,189,248,0.28)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConsumerRegisterSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="consumer-reg-name"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1 ml-1"
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Contoh: Rina Wijaya"
                      maxLength={80}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-phone"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1 ml-1"
                  >
                    No. HP / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-phone"
                      type="tel"
                      inputMode="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      maxLength={24}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 font-mono text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-uid"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1 ml-1"
                  >
                    User ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-uid"
                      type="text"
                      value={regUserId}
                      onChange={(e) => setRegUserId(e.target.value)}
                      placeholder="Buat User ID (tanpa spasi)"
                      autoComplete="off"
                      autoCapitalize="none"
                      maxLength={60}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-pass"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1 ml-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-pass"
                      type={showRegPass ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 4 karakter"
                      autoComplete="new-password"
                      maxLength={100}
                      required
                      className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((prev) => !prev)}
                      aria-label={showRegPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full hover:bg-sky-100 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#A7F3D0] to-[#7DD3FC] hover:brightness-[1.03] text-[#1E293B] border border-emerald-300 font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(16,185,129,0.2)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>{loading ? 'Mendaftar...' : 'Daftar Akun Konsumen'}</span>
                </button>
              </form>
            )}
          </section>
        )}

        {/* TOKO LOGIN / REGISTER GRATIS CARD */}
        {roleMode === 'store' && (
          <section className="bg-white/95 backdrop-blur-xs rounded-3xl border border-emerald-200/90 shadow-[0_20px_50px_rgba(148,163,184,0.22)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="text-xs font-extrabold text-emerald-800 bg-[#D1FAE5] px-3 py-1 rounded-full">
                Portal Toko
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F1F5F9] border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Login Toko
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('register');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Register Toko Gratis
              </button>
            </div>

            {subTab === 'login' ? (
              <form
                onSubmit={(e) => void handleUnifiedLoginSubmit(e, 'store')}
                className="space-y-4"
              >
                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
                  >
                    {tr(errorMsg)}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="store-login-uid"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1.5 ml-1"
                  >
                    User ID Owner / Pegawai Toko
                  </label>
                  <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#0284C7] absolute left-4 pointer-events-none" />
                    <input
                      id="store-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder="Masukkan User ID Owner atau Pegawai"
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[48px] pl-11 pr-5 py-2.5 rounded-full bg-transparent text-[#1E293B] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="store-login-pass"
                    className="block text-xs font-extrabold text-[#1E293B] mb-1.5 ml-1"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center rounded-full bg-[#F8FAFC] border border-sky-200 focus-within:border-[#38BDF8] focus-within:bg-white transition-all">
                    <PastelPadlockIcon className="w-4.5 h-4.5 absolute left-4 pointer-events-none" />
                    <input
                      id="store-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password toko"
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-full bg-transparent text-[#1E293B] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-full hover:bg-sky-100/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border border-sky-300 font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(56,189,248,0.28)]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{loading ? 'Memverifikasi...' : 'Masuk Toko'}</span>
                </button>
              </form>
            ) : (
              <StoreRegistrationForm
                isOnline={isOnline}
                onSuccess={(store, token) => onStoreLoginSuccess(store, 'owner', token)}
              />
            )}
          </section>
        )}
      </div>

      {/* Developer Login Modal */}
      {devModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-login-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDevModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full border border-sky-200 shadow-[0_24px_60px_rgba(15,23,42,0.25)] overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#E0F2FE] to-[#ECFDF5] border-b border-sky-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#0284C7]" />
                <h2 id="dev-login-title" className="font-display text-base font-extrabold text-[#1E293B]">
                  Masuk Pengembang
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDevModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDeveloperSubmit} className="p-5 space-y-4">
              {devError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {devError}
                </div>
              )}

              <div>
                <label htmlFor="dev-pass-input" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
                  Password Pengembang
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="dev-pass-input"
                    type={showDevPass ? 'text' : 'password'}
                    value={devPassword}
                    onChange={(e) => setDevPassword(e.target.value)}
                    placeholder="Masukkan password pengembang"
                    autoFocus
                    required
                    className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDevPass((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-sky-100 flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    {showDevPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={devLoading}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#7DD3FC] border border-sky-300 text-[#0F172A] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {devLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{devLoading ? 'Memverifikasi...' : 'Masuk Pengembang'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
