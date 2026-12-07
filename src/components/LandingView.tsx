import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ExternalLink,
  Lock,
  QrCode,
  X,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../constants/categories';
import type { HomeAdsPayload, StorePublicInfo } from '../types';
import { HomeAdBannerBar } from './HomeAdBannerBar';
import {
  CompareScaleBadgeIcon,
  MagicWandStarIcon,
  NurseryBabyAvatar,
  NurseryCornerDecorations,
  PandaCharacterBadge,
  PastelBagHeartIcon,
  StarCharacterBadge,
  StoryBookHeartIcon,
  WavingHandHeartIcon,
} from './MockupIcons';
import { useI18n } from '../i18n/I18nContext';
import { TrialInfoBadge } from './TrialInfoBadge';

export type BerandaFeatureIntent = 'compare' | 'recommend' | 'info' | 'ai_search';

const QUICK_FEATURES_TITLE: Record<string, string> = {
  id: 'Asisten Pintar Konsumen',
  zh: '顾客智能导购功能',
  en: 'Smart Customer Tools',
  pt: 'Ferramentas Inteligentes',
  ms: 'Alat Pintar Pengguna',
};

interface LandingViewProps {
  selectedStore: StorePublicInfo | null;
  homeAds: HomeAdsPayload;
  isBarcodeConsumerMode?: boolean;
  isTrialMode?: boolean;
  onSelectConsumer: (intent?: BerandaFeatureIntent) => void;
  onSelectStaff: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  selectedStore,
  homeAds,
  isBarcodeConsumerMode = false,
  isTrialMode = false,
  onSelectConsumer,
  onSelectStaff,
}) => {
  const { language, t, tr } = useI18n();
  const isPriorityLockedByTrial = Boolean(isTrialMode || selectedStore?.isTrial);
  const isBarcodeUnlocked = Boolean(
    !isPriorityLockedByTrial &&
      selectedStore &&
      selectedStore.isRegistered &&
      selectedStore.isSubscriptionValid
  );
  const [blockedWarning, setBlockedWarning] = useState('');
  const [priorityLockedNotice, setPriorityLockedNotice] = useState('');
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloadingQr, setDownloadingQr] = useState(false);

  // Permanent, unchanging URL per store ID so printed keychain QR codes never change shape
  const storeBrowserUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    const url = new URL(window.location.origin);
    if (selectedStore?.id) {
      url.searchParams.set('b', String(selectedStore.id));
    }
    return url.toString();
  }, [selectedStore?.id]);

  useEffect(() => {
    if (!barcodeModalOpen || !storeBrowserUrl) return;
    let cancelled = false;
    setQrDataUrl('');
    QRCode.toDataURL(storeBrowserUrl, {
      errorCorrectionLevel: 'M',
      width: 512,
      margin: 2,
      color: {
        dark: '#1E293B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [barcodeModalOpen, storeBrowserUrl]);

  const handleDownloadBarcode = async () => {
    if (!qrDataUrl || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 680;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(0, 0, canvas.width, 132);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Smart Baby Assistant', canvas.width / 2, 58);

      ctx.fillStyle = '#0369A1';
      ctx.font = '600 22px sans-serif';
      ctx.fillText(selectedStore?.name || 'Toko Perlengkapan Bayi', canvas.width / 2, 98);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat QR image'));
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, 100, 176, 480, 480);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(t('landing.priorityCanvasStore'), canvas.width / 2, 706);

      ctx.fillStyle = '#475569';
      ctx.font = '18px sans-serif';
      ctx.fillText(t('landing.priorityCanvasFooter'), canvas.width / 2, 746);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = (selectedStore?.name || 'toko')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.download = `orderan-prioritas-${slug || 'toko'}.png`;
      link.href = pngUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleConsumerClick = (intent?: BerandaFeatureIntent) => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isSubscriptionValid) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectConsumer(intent);
  };

  const handleStaffClick = () => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isSubscriptionValid) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectStaff();
  };

  const hasBottomBanners = homeAds.banners.length > 0;
  const replaceHeroBabyImage = false;

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-8 lg:py-10 2xl:py-12 space-y-6 lg:space-y-8 overflow-x-clip">
      {/* MAIN HERO SECTION */}
      <section
        className={`grid grid-cols-1 gap-6 lg:gap-8 2xl:gap-10 items-stretch ${
          replaceHeroBabyImage ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
        }`}
      >
        <div
          className={`relative animate-pastel-enter stagger-1 ${
            replaceHeroBabyImage ? 'lg:col-span-1' : 'lg:col-span-7'
          }`}
        >
          {/* 3D Peeking Baby & Nursery Toy Accents Framing the Card */}
          <NurseryCornerDecorations />

          {/* Clean Floating White Rounded-3xl Hero Card */}
          <div className="relative z-10 h-full rounded-3xl bg-white/95 backdrop-blur-xs border border-sky-200/80 p-5 sm:p-8 lg:p-9 2xl:p-11 shadow-[0_18px_45px_rgba(148,163,184,0.2)] flex flex-col justify-between">
            <div>
              {/* Mascot Header Lockup */}
              <div className="flex items-center justify-between gap-3 mb-5 animate-pastel-enter stagger-1">
                <div className="flex items-center gap-3.5 min-w-0">
                  <NurseryBabyAvatar className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
                    <div className="min-w-0">
                    <p className="font-display text-lg sm:text-xl 2xl:text-2xl font-extrabold text-[#1E293B] leading-tight truncate">
                      {isBarcodeConsumerMode && selectedStore?.name
                        ? selectedStore.name
                        : 'Smart Baby Assistant'}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#475569] leading-snug">
                      {t('landing.subtitle')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Friendly Greeting Headline */}
              <div className="flex items-center flex-wrap gap-2 mb-2.5 sm:mb-3 animate-pastel-enter stagger-2">
                <h1
                  className="font-display text-[1.85rem] sm:text-4xl lg:text-[2.45rem] 2xl:text-5xl font-black leading-[1.12] tracking-tight text-[#1E293B]"
                  style={{ textWrap: 'balance' }}
                >
                  {isBarcodeConsumerMode && selectedStore?.name ? (
                    t('landing.greetingWelcome', { store: selectedStore.name })
                  ) : (
                    <span className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#059669] bg-clip-text text-transparent">
                      {t('landing.greetingCustomer')}
                    </span>
                  )}
                </h1>
                <WavingHandHeartIcon className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 -mt-0.5" />
              </div>

              <p className="text-sm sm:text-base lg:text-lg text-[#475569] font-medium leading-relaxed max-w-2xl mb-4 sm:mb-5 animate-pastel-enter stagger-2">
                {isBarcodeConsumerMode ? t('landing.heroDescCustomer') : t('landing.heroDescStore')}
              </p>

              {blockedWarning && (
                <div className="mb-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="mt-0.5">{blockedWarning}</p>
                  </div>
                </div>
              )}

              {/* MAIN MENU CHOICES (Primary Actions First) */}
              <div className="space-y-3 mb-5 sm:mb-6 animate-pastel-enter stagger-3">
                <div className={`grid grid-cols-1 ${isBarcodeConsumerMode ? '' : 'sm:grid-cols-2'} gap-3`}>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick()}
                      className={`btn-pastel-spring group relative w-full h-full flex items-center justify-between gap-3 text-left pl-4 pr-9 py-4 sm:pl-5 sm:pr-10 sm:py-5 rounded-3xl border min-h-[84px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/60 ${
                        selectedStore?.isSubscriptionValid
                          ? 'btn-pastel-shimmer bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border-sky-300 shadow-[0_12px_28px_rgba(125,211,252,0.34)]'
                          : 'bg-slate-200 border-slate-300 text-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-12 h-12 rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-xs">
                          <PastelBagHeartIcon className="w-7 h-7" />
                        </span>
                        <div className="min-w-0">
                          <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug text-[#1E293B]">
                            {t('landing.shopBtn')} · {t('landing.shopBtnRole')}
                          </span>
                          <span className="block text-xs sm:text-sm mt-0.5 leading-snug text-[#334155] font-medium">
                            {selectedStore?.name || t('app.name')}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 shrink-0 text-[#0F172A] opacity-85 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="consumer_shop"
                      positionClass="top-2 right-2"
                    />
                  </div>

                  {!isBarcodeConsumerMode && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={handleStaffClick}
                        className={`btn-pastel-spring group relative w-full h-full flex items-center justify-between gap-3 text-left pl-4 pr-9 py-4 sm:pl-5 sm:pr-10 sm:py-5 rounded-3xl border min-h-[84px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/45 ${
                          selectedStore?.isSubscriptionValid
                            ? 'bg-gradient-to-br from-[#F8FAFC] to-[#E0F2FE]/80 hover:from-[#F0F9FF] hover:to-[#BAE6FD]/55 text-[#1E293B] border-sky-200 shadow-[0_8px_22px_rgba(148,163,184,0.16)]'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-12 h-12 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                            <Lock className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                              {t('landing.staffBtn')}
                            </span>
                            <span className="block text-xs sm:text-sm text-[#475569] mt-0.5 leading-snug">
                              {t('staff.tabProducts')} · {t('staff.tabOrders')}
                            </span>
                          </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-[#0284C7] shrink-0 group-hover:translate-x-1 transition-transform" />
                      </button>
                      <TrialInfoBadge
                        enabled={isPriorityLockedByTrial}
                        featureKey="staff_portal"
                        positionClass="top-2 right-2"
                      />
                    </div>
                  )}
                </div>

                {/* ORDERAN PRIORITAS MENU ENTRY */}
                {!isBarcodeConsumerMode && (
                  <div className="space-y-2">
                    <div className="relative">
                      <button
                        type="button"
                        disabled={!isBarcodeUnlocked && !isPriorityLockedByTrial}
                        aria-disabled={!isBarcodeUnlocked}
                        onClick={() => {
                          if (isPriorityLockedByTrial) {
                            setPriorityLockedNotice(t('landing.priorityLockedMsg'));
                            return;
                          }
                          if (!isBarcodeUnlocked) {
                            setPriorityLockedNotice(t('landing.priorityBlockedMsg'));
                            return;
                          }
                          setPriorityLockedNotice('');
                          setBarcodeModalOpen(true);
                        }}
                        className={`btn-pastel-spring group w-full flex items-center justify-between gap-3.5 pl-4 pr-10 py-3 sm:pl-5 sm:pr-11 rounded-2xl border ${
                          isBarcodeUnlocked
                            ? 'bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/90 hover:to-[#FDE68A]/80 border-amber-200 text-[#1E293B] cursor-pointer shadow-[0_6px_16px_rgba(253,230,138,0.25)]'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 text-left min-w-0">
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isBarcodeUnlocked
                                ? 'bg-[#FDE68A] text-[#92400E]'
                                : 'bg-slate-200 text-slate-400'
                            }`}
                          >
                            {isPriorityLockedByTrial ? (
                              <Lock className="w-4 h-4" />
                            ) : (
                              <QrCode className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span
                              className={`block font-display text-sm font-extrabold ${
                                isBarcodeUnlocked ? 'text-[#1E293B]' : 'text-slate-500'
                              }`}
                            >
                              {t('landing.priorityOrderBtn')}{' '}
                              {!isBarcodeUnlocked && `(${t('landing.priorityLocked')})`}
                            </span>
                            <span
                              className={`block text-[11px] sm:text-xs leading-snug line-clamp-1 ${
                                isBarcodeUnlocked ? 'text-[#475569]' : 'text-slate-500'
                              }`}
                            >
                              {isPriorityLockedByTrial
                                ? t('landing.priorityLockedMsg')
                                : t('landing.priorityOrderSub')}
                            </span>
                          </div>
                        </div>
                        {isBarcodeUnlocked ? (
                          <ArrowRight className="w-4 h-4 text-[#B45309] group-hover:translate-x-0.5 transition-all shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      <TrialInfoBadge
                        enabled={isPriorityLockedByTrial}
                        featureKey="priority_order"
                        positionClass="top-2 right-2"
                      />
                    </div>

                    {priorityLockedNotice && (
                      <div
                        role="status"
                        className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-semibold flex items-center gap-2"
                      >
                        <Lock className="w-4 h-4 shrink-0 text-amber-700" />
                        <span>{priorityLockedNotice}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* QUICK CONSUMER AI SHORTCUTS */}
              <div className="pt-4 border-t border-sky-100 animate-pastel-enter stagger-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7] mb-2.5">
                  {QUICK_FEATURES_TITLE[language] || QUICK_FEATURES_TITLE.id}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="relative h-full">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('compare')}
                      className="btn-pastel-spring group w-full h-full min-h-[64px] sm:min-h-[104px] p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-[#F0F9FF] to-[#E0F2FE] hover:from-[#E0F2FE] hover:to-[#BAE6FD]/75 border border-sky-200 hover:border-sky-300 shadow-xs flex sm:flex-col items-center sm:items-start justify-between gap-2.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-auto sm:w-full gap-2 shrink-0">
                        <CompareScaleBadgeIcon className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 group-hover:scale-105 transition-transform" />
                        <PandaCharacterBadge className="hidden sm:block w-7 h-7 shrink-0 group-hover:rotate-6 transition-transform" />
                      </div>
                      <div className="flex-1 sm:flex-none min-w-0 pr-5 sm:pr-0">
                        <span className="block font-display text-sm font-extrabold text-[#1E293B] leading-snug">
                          {t('landing.feature1Title')}
                        </span>
                        <span className="block text-[11px] font-medium text-[#475569] mt-0.5 leading-snug line-clamp-2">
                          {t('landing.feature1Desc')}
                        </span>
                      </div>
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="compare"
                      positionClass="top-2 right-2"
                    />
                  </div>

                  <div className="relative h-full">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('recommend')}
                      className="btn-pastel-spring group w-full h-full min-h-[64px] sm:min-h-[104px] p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-[#FFFDF2] to-[#FEF3C7] hover:from-[#FEF9C3] hover:to-[#FDE68A]/85 border border-amber-200 hover:border-amber-300 shadow-xs flex sm:flex-col items-center sm:items-start justify-between gap-2.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-auto sm:w-full gap-2 shrink-0">
                        <MagicWandStarIcon className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 group-hover:scale-105 transition-transform" />
                        <StarCharacterBadge
                          variant="yellow"
                          className="hidden sm:block w-7 h-7 shrink-0 group-hover:rotate-6 transition-transform"
                        />
                      </div>
                      <div className="flex-1 sm:flex-none min-w-0 pr-5 sm:pr-0">
                        <span className="block font-display text-sm font-extrabold text-[#1E293B] leading-snug">
                          {t('landing.feature2Title')}
                        </span>
                        <span className="block text-[11px] font-medium text-[#475569] mt-0.5 leading-snug line-clamp-2">
                          {t('landing.feature2Desc')}
                        </span>
                      </div>
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="recommend"
                      positionClass="top-2 right-2"
                    />
                  </div>

                  <div className="relative h-full">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('info')}
                      className="btn-pastel-spring group w-full h-full min-h-[64px] sm:min-h-[104px] p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-[#F0FDF4] to-[#D1FAE5] hover:from-[#DCFCE7] hover:to-[#A7F3D0]/80 border border-emerald-200 hover:border-emerald-300 shadow-xs flex sm:flex-col items-center sm:items-start justify-between gap-2.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-auto sm:w-full gap-2 shrink-0">
                        <StoryBookHeartIcon className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 group-hover:scale-105 transition-transform" />
                        <StarCharacterBadge
                          variant="lavender"
                          className="hidden sm:block w-7 h-7 shrink-0 group-hover:-rotate-6 transition-transform"
                        />
                      </div>
                      <div className="flex-1 sm:flex-none min-w-0 pr-5 sm:pr-0">
                        <span className="block font-display text-sm font-extrabold text-[#1E293B] leading-snug">
                          {t('landing.feature3Title')}
                        </span>
                        <span className="block text-[11px] font-medium text-[#475569] mt-0.5 leading-snug line-clamp-2">
                          {t('landing.feature3Desc')}
                        </span>
                      </div>
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="info"
                      positionClass="top-2 right-2"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Hero Image Showcase */}
        {!replaceHeroBabyImage && (
          <div className="lg:col-span-5 flex animate-pastel-enter stagger-3">
            <div className="relative w-full rounded-3xl bg-white/95 p-3 shadow-[0_18px_45px_rgba(148,163,184,0.2)] border border-sky-200/80 flex">
              <div className="relative w-full rounded-[20px] overflow-hidden bg-[#E0F2FE] aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-full">
                <img
                  src={HERO_IMAGE_URL}
                  alt={t('app.name')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 bg-gradient-to-t from-slate-900/80 via-slate-900/40 to-transparent text-white">
                  {selectedStore && (
                    <p className="text-xs sm:text-sm font-semibold text-[#BAE6FD]">
                      {selectedStore.name}
                    </p>
                  )}
                  <p className="text-sm sm:text-lg 2xl:text-xl font-display font-bold mt-0.5">
                    {t('app.subtitleTag')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* VERY BOTTOM BANNER IMAGE ADS */}
      {hasBottomBanners && <HomeAdBannerBar banners={homeAds.banners} storeId={selectedStore?.id} />}

      {/* ORDERAN PRIORITAS MODAL */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="barcode-modal-title"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)]">
            <div className="sticky top-0 z-10 px-5 sm:px-6 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200/70 text-[#1E293B] flex items-center justify-between gap-3">
              <div>
                <h2 id="barcode-modal-title" className="font-display text-lg sm:text-xl font-extrabold">
                  {t('landing.priorityModalTitle')}
                </h2>
                <p className="text-xs font-semibold text-[#0369A1]">
                  {selectedStore?.name || 'Smart Baby Assistant'} · {t('landing.priorityOrderSub')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeModalOpen(false)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 text-center">
              <div className="mx-auto w-44 h-44 sm:w-56 sm:h-56 rounded-2xl border border-sky-200 bg-white p-3 flex items-center justify-center shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={t('landing.priorityModalTitle')}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300" />
                )}
              </div>

              <p className="text-xs text-[#475569] leading-relaxed">
                {t('landing.priorityScanDesc')}
              </p>

              <div className="bg-[#F0F9FF] rounded-2xl border border-sky-200 px-3.5 py-2.5 text-left space-y-1">
                <p className="text-[11px] font-medium text-[#475569]">
                  {t('landing.priorityLinkLabel')}
                </p>
                <p className="font-mono text-xs text-[#0369A1] break-all select-all">
                  {storeBrowserUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!qrDataUrl || downloadingQr}
                  onClick={handleDownloadBarcode}
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 shrink-0 text-[#0284C7]" />
                  <span>{downloadingQr ? t('common.loading') : t('landing.priorityDownloadBtn')}</span>
                </button>

                <a
                  href={storeBrowserUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(125,211,252,0.28)]"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>{t('landing.priorityOrderBtn')}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
