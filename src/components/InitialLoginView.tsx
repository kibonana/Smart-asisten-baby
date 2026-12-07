import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User, WifiOff } from 'lucide-react';
import {
  authenticateUnifiedLogin,
  toFriendlyAuthError,
  TRIAL_PASSWORD,
  TRIAL_USER_ID,
} from '../services/authService';
import type { SalesAccountRecord, StorePublicInfo } from '../types';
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
      const result = await authenticateUnifiedLogin({
        userId: cleanUserId,
        password: rawPassword,
        isOnline,
      });

      setPassword('');
      if (result.role === 'developer') {
        onDeveloperLoginSuccess(result.token);
      } else if (result.role === 'sales') {
        onSalesLoginSuccess?.(result.account);
      } else {
        onStoreLoginSuccess(result.store, result.role, result.token);
      }
    } catch (err: unknown) {
      const friendly = toFriendlyAuthError(err, 'User ID atau password tidak sesuai.');
      setErrorMsg(tr(friendly));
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
    setUserId(TRIAL_USER_ID);
    setPassword(TRIAL_PASSWORD);
    await performLogin(TRIAL_USER_ID, TRIAL_PASSWORD, true);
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
