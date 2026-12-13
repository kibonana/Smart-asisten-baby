import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Phone,
  Shield,
  ShoppingCart,
  Store,
  User,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import {
  authenticateDeveloperAccount,
  authenticateUnifiedLogin,
  registerConsumerAccount,
  toFriendlyAuthError,
} from '../services/authService';
import type { ConsumerAccount, StorePublicInfo, StoreStaffAccount } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { SupermarketQueueIllustration } from './DuluinBackdrop';
import { LanguageSwitcher } from './LanguageSwitcher';
import { DuluinLogoMark } from './MockupIcons';
import { StoreRegistrationForm } from './StoreRegistrationForm';

interface InitialLoginViewProps {
  isOnline: boolean;
  sessionNotice?: string;
  onClearSessionNotice?: () => void;
  onStoreLoginSuccess: (
    store: StorePublicInfo,
    role: 'staff' | 'sprinter' | 'owner',
    token: string,
    staffAccount?: StoreStaffAccount
  ) => void;
  onConsumerLoginSuccess: (consumer: ConsumerAccount, token: string) => void;
  onDeveloperLoginSuccess: (devToken: string) => void;
}

type RolePortalMode = 'home' | 'consumer' | 'store' | 'developer';
type AuthSubTab = 'login' | 'register';

const DEV_TRIGGER_CLICKS = 6;
const DEV_CLICK_RESET_MS = 2500;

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

  // Developer Login state (accessed via 6x sequential clicks on Duluin app icon)
  const [devPassword, setDevPassword] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const logoClickCountRef = useRef(0);
  const logoClickTimerRef = useRef<number | null>(null);

  const resetLogoClickCounter = () => {
    logoClickCountRef.current = 0;
    if (logoClickTimerRef.current !== null) {
      window.clearTimeout(logoClickTimerRef.current);
      logoClickTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (logoClickTimerRef.current !== null) {
        window.clearTimeout(logoClickTimerRef.current);
      }
    };
  }, []);

  const switchRoleMode = (nextMode: RolePortalMode) => {
    resetLogoClickCounter();
    setRoleMode(nextMode);
    setSubTab('login');
    setErrorMsg('');
    setDevError('');
    setDevPassword('');
    setLoginUserId('');
    setLoginPassword('');
    onClearSessionNotice?.();
  };

  const handleDuluinIconClick = () => {
    if (logoClickTimerRef.current !== null) {
      window.clearTimeout(logoClickTimerRef.current);
      logoClickTimerRef.current = null;
    }

    const nextCount = logoClickCountRef.current + 1;
    if (nextCount >= DEV_TRIGGER_CLICKS) {
      resetLogoClickCounter();
      setRoleMode('developer');
      setErrorMsg('');
      setDevError('');
      setDevPassword('');
      setShowDevPass(false);
      onClearSessionNotice?.();
      return;
    }

    logoClickCountRef.current = nextCount;
    logoClickTimerRef.current = window.setTimeout(() => {
      logoClickCountRef.current = 0;
      logoClickTimerRef.current = null;
    }, DEV_CLICK_RESET_MS);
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
      resetLogoClickCounter();
      onDeveloperLoginSuccess(token);
    } catch (err) {
      setDevError(toFriendlyAuthError(err, 'Password Pengembang salah.'));
    } finally {
      setDevLoading(false);
    }
  };

  return (
    <main className="relative min-h-[100dvh] w-full flex flex-col items-center justify-between px-4 pt-12 pb-10 sm:px-6 sm:pt-10 sm:pb-12 overflow-x-clip bg-gradient-to-b from-[#F8FAFC] via-[#F1F5F9] to-[#F8FAFC]">
      {/* Top-right Language Switcher */}
      <div className="absolute top-3.5 right-3.5 sm:top-6 sm:right-6 z-30">
        <LanguageSwitcher />
      </div>

      {/* Horizontal Duluin Brand Lockup matching mockup (6x click on icon opens Developer Login) */}
      <header className="relative z-10 w-full max-w-2xl text-center pt-2 pb-3 sm:pb-4 animate-pastel-enter stagger-1">
        <div className="inline-flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDuluinIconClick}
            aria-label="Ikon Aplikasi Duluin"
            className="group relative rounded-2xl p-0.5 transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-300/60 cursor-pointer"
          >
            <DuluinLogoMark className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_6px_14px_rgba(220,38,38,0.25)] transition-transform duration-150 group-hover:scale-[1.04]" />
          </button>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#DC2626]">
            Duluin
          </h1>
        </div>
        <p className="text-sm sm:text-base font-medium text-[#334155] mt-1.5">
          Jalur prioritas belanja harian mu
        </p>
      </header>

      {/* Center Content */}
      <div
        className={`relative z-10 w-full flex-1 flex flex-col items-center justify-center ${
          roleMode === 'home'
            ? 'max-w-3xl'
            : roleMode === 'store' && subTab === 'register'
              ? 'max-w-2xl'
              : 'max-w-[440px]'
        }`}
      >
        {/* Global Notices */}
        {!isOnline && (
          <div className="w-full max-w-lg mb-3 p-3.5 rounded-2xl bg-amber-50/95 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5 shadow-xs">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>Perangkat sedang offline. Hanya akun yang pernah login di perangkat ini yang dapat masuk.</span>
          </div>
        )}

        {sessionNotice && (
          <div
            role="status"
            className="w-full max-w-lg mb-3 p-3.5 rounded-2xl bg-white/95 border border-sky-200 text-[#0F172A] text-xs sm:text-sm font-medium shadow-xs"
          >
            {tr(sessionNotice)}
          </div>
        )}

        {/* HOME VIEW: ILLUSTRATION BAND + 2 CLEAN CARDS (KONSUMEN & TOKO) */}
        {roleMode === 'home' && (
          <div className="w-full flex flex-col items-center">
            {/* Supermarket 2-Queue Contrast Scene (Red Long Queue vs. Green Priority 1-Person Lane) */}
            <div className="relative w-full max-w-2xl rounded-3xl overflow-hidden border border-slate-200/70 shadow-[0_12px_36px_rgba(15,23,42,0.06)] bg-white">
              <div className="aspect-[16/9] sm:aspect-[2/1] w-full">
                <SupermarketQueueIllustration className="w-full h-full object-cover" />
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/55 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white/75 to-transparent" />
            </div>

            {/* Two Clean Choice Cards Overlapping Slightly Below Illustration (Matching Mockup) */}
            <section className="relative z-10 w-full max-w-md sm:max-w-2xl -mt-5 sm:-mt-7 px-1 sm:px-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 animate-pastel-enter stagger-2">
              {/* Card 1: Konsumen */}
              <button
                type="button"
                onClick={() => switchRoleMode('consumer')}
                className="group text-left bg-white/98 hover:bg-white rounded-3xl border border-slate-200/90 hover:border-blue-300 p-4 sm:p-5 shadow-[0_16px_38px_rgba(15,23,42,0.09)] transition-all cursor-pointer btn-pastel-spring"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(37,99,235,0.28)] shrink-0">
                    <ShoppingCart className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A] tracking-tight">
                    Konsumen
                  </h2>
                </div>
                <div className="mt-3.5 px-3.5 py-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 group-hover:bg-blue-50/60 group-hover:border-blue-200 flex items-center justify-between gap-2 transition-colors">
                  <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    Masuk / Daftar Konsumen
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>

              {/* Card 2: Toko */}
              <button
                type="button"
                onClick={() => switchRoleMode('store')}
                className="group text-left bg-white/98 hover:bg-white rounded-3xl border border-slate-200/90 hover:border-emerald-300 p-4 sm:p-5 shadow-[0_16px_38px_rgba(15,23,42,0.09)] transition-all cursor-pointer btn-pastel-spring"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(16,185,129,0.28)] shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A] tracking-tight">
                      Toko
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    100% Gratis
                  </span>
                </div>
                <div className="mt-3.5 px-3.5 py-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 group-hover:bg-emerald-50/60 group-hover:border-emerald-200 flex items-center justify-between gap-2 transition-colors">
                  <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    Masuk / Daftar Toko Gratis
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#059669] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>
            </section>
          </div>
        )}

        {/* KONSUMEN LOGIN / REGISTER CARD */}
        {roleMode === 'consumer' && (
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="text-xs font-bold text-[#1D4ED8] tracking-wide">
                Portal Konsumen
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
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
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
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
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    User ID
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#2563EB] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 pointer-events-none" />
                    <input
                      id="consumer-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder="Masukkan User ID Anda"
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-login-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#2563EB] focus-within:bg-white transition-all">
                    <Lock className="w-4 h-4 text-[#2563EB] absolute left-3.5 pointer-events-none" />
                    <input
                      id="consumer-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(37,99,235,0.25)]"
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
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="consumer-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Contoh: Rina Wijaya"
                      maxLength={80}
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-phone"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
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
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-uid"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
                  >
                    User ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="consumer-reg-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1"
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
                      className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((prev) => !prev)}
                      aria-label={showRegPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(16,185,129,0.24)]"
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
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-[#047857] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="text-xs font-bold text-[#047857] tracking-wide">
                Portal Toko
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setSubTab('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'login'
                    ? 'bg-white text-[#047857] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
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
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  subTab === 'register'
                    ? 'bg-white text-[#047857] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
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
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    User ID Owner / Kasir / Sprinter
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#059669] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-[#059669] absolute left-3.5 pointer-events-none" />
                    <input
                      id="store-login-uid"
                      type="text"
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder="Masukkan User ID Owner, Kasir, atau Sprinter"
                      autoComplete="off"
                      autoCapitalize="none"
                      required
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="store-login-pass"
                    className="block text-xs font-bold text-[#0F172A] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#059669] focus-within:bg-white transition-all">
                    <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 pointer-events-none" />
                    <input
                      id="store-login-pass"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password toko"
                      autoComplete="current-password"
                      required
                      className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] hover:brightness-105 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(16,185,129,0.24)]"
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

        {/* DEVELOPER LOGIN VIEW (ACCESSED VIA 6X CLICK ON DULUIN APP ICON) */}
        {roleMode === 'developer' && (
          <section className="w-full bg-white/96 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.14)] p-5 sm:p-7 space-y-5 animate-pastel-enter">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchRoleMode('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="text-xs font-bold text-[#0F172A] tracking-wide inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Login Pengembang</span>
              </span>
            </div>

            <form onSubmit={handleDeveloperSubmit} className="space-y-4">
              {devError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
                >
                  {devError}
                </div>
              )}

              <div>
                <label
                  htmlFor="dev-pass-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1.5"
                >
                  Password Pengembang
                </label>
                <div className="relative flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:border-[#DC2626] focus-within:bg-white transition-all">
                  <Lock className="w-4 h-4 text-[#DC2626] absolute left-3.5 pointer-events-none" />
                  <input
                    id="dev-pass-input"
                    type={showDevPass ? 'text' : 'password'}
                    value={devPassword}
                    onChange={(e) => setDevPassword(e.target.value)}
                    placeholder="Masukkan password pengembang"
                    autoFocus
                    required
                    className="w-full min-h-[46px] pl-10 pr-12 py-2 rounded-xl bg-transparent text-[#0F172A] text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDevPass((prev) => !prev)}
                    aria-label={showDevPass ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    {showDevPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={devLoading}
                className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E293B] hover:brightness-110 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(15,23,42,0.22)]"
              >
                {devLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{devLoading ? 'Memverifikasi...' : 'Masuk Pengembang'}</span>
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Subtle spacing footer cushion */}
      <div className="h-2 shrink-0" />
    </main>
  );
};
