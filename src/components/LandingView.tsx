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
import { TrialInfoBadge } from './TrialInfoBadge';

export type BerandaFeatureIntent = 'compare' | 'recommend' | 'info';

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
        dark: '#0F2744',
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

      ctx.fillStyle = '#0F4C81';
      ctx.fillRect(0, 0, canvas.width, 132);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Smart Baby Assistant', canvas.width / 2, 58);

      ctx.fillStyle = '#BAE6FD';
      ctx.font = '600 22px sans-serif';
      ctx.fillText(selectedStore?.name || 'Toko Perlengkapan Bayi', canvas.width / 2, 98);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat QR image'));
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, 100, 176, 480, 480);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('Scan untuk Orderan Prioritas', canvas.width / 2, 706);

      ctx.fillStyle = '#475569';
      ctx.font = '18px sans-serif';
      ctx.fillText('Buka di browser HP · Biaya Orderan Prioritas Rp 10.000', canvas.width / 2, 746);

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
      setBlockedWarning('Toko belum tersedia saat ini. Hubungi pengembang untuk aktivasi toko.');
      return;
    }
    if (!selectedStore.isSubscriptionValid) {
      setBlockedWarning(
        selectedStore.blockReason ||
          'Masa berlangganan toko ini telah berakhir atau sedang dinonaktifkan. Menu Konsumen tidak dapat diakses.'
      );
      return;
    }
    setBlockedWarning('');
    onSelectConsumer(intent);
  };

  const handleStaffClick = () => {
    if (!selectedStore) {
      setBlockedWarning('Toko belum tersedia saat ini. Hubungi pengembang untuk aktivasi toko.');
      return;
    }
    if (!selectedStore.isSubscriptionValid) {
      setBlockedWarning(
        selectedStore.blockReason ||
          'Masa berlangganan toko ini telah berakhir atau sedang dinonaktifkan. Menu Pegawai Toko tidak dapat diakses.'
      );
      return;
    }
    setBlockedWarning('');
    onSelectStaff();
  };

  const hasBottomBanners = homeAds.banners.length > 0;
  const replaceHeroBabyImage = false;

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-8 lg:py-10 space-y-6 lg:space-y-8 overflow-x-clip">
      {/* MAIN PASTEL NURSERY HERO SECTION (Responsive across HP, Tablet, Desktop & TV) */}
      <section
        className={`grid grid-cols-1 gap-6 lg:gap-8 items-stretch ${
          replaceHeroBabyImage ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
        }`}
      >
        <div
          className={`relative ${
            replaceHeroBabyImage ? 'lg:col-span-1' : 'lg:col-span-7'
          }`}
        >
          {/* Playful Pastel Storybook Illustrations Framing the Card */}
          <NurseryCornerDecorations />

          {/* Outer Soft Pastel Card Shell */}
          <div className="relative z-10 h-full rounded-[34px] bg-white/92 backdrop-blur-md p-2.5 sm:p-3.5 shadow-[0_14px_40px_rgba(120,170,220,0.20)] border border-white">
            {/* Inner Stitched Dashed Frame (Nursery Quilt Motif) */}
            <div className="h-full flex flex-col justify-between rounded-[26px] border-2 border-dashed border-[#B7D7F2] bg-gradient-to-b from-[#F5FAFF]/95 via-white/95 to-[#FFF7F3]/95 px-4 py-5 sm:px-7 sm:py-7 lg:px-9 lg:py-8">
              <div>
                {/* Mascot Header Lockup */}
                <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <NurseryBabyAvatar className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-xs" />
                    <div className="min-w-0">
                      <p className="font-display text-lg sm:text-xl 2xl:text-2xl font-extrabold text-[#16365D] leading-tight truncate">
                        {isBarcodeConsumerMode && selectedStore?.name
                          ? selectedStore.name
                          : 'Smart Baby Assistant'}
                      </p>
                      <p className="text-xs sm:text-sm font-medium text-[#3B4F66] leading-snug">
                        {isBarcodeConsumerMode && selectedStore?.name
                          ? 'Beranda Resmi Toko · Smart Baby Assistant'
                          : 'Belanja lebih pintar, untuk si kecil'}
                      </p>
                    </div>
                  </div>

                  {/* Subtle Fluffy Cloud Accent */}
                  <svg
                    viewBox="0 0 64 36"
                    className="hidden sm:block w-12 h-7 shrink-0 opacity-85"
                    aria-hidden="true"
                  >
                    <path
                      d="M14 30h36c6.6 0 12-4.7 12-10.5 0-5.2-4.4-9.6-10.2-10.4C49.8 4 44.3 1 37.8 1c-6.3 0-11.8 3.3-14.1 8.1-1.3-.5-2.7-.8-4.2-.8-6.4 0-11.5 4.6-11.5 10.3 0 .6.1 1.2.2 1.8C3.5 21.1 0 24.8 0 29c0 .6 6.2 1 14 1z"
                      fill="#DCEEFF"
                      stroke="#9BCBF5"
                      strokeWidth="1.6"
                    />
                  </svg>
                </div>

                {/* Friendly Greeting Headline */}
                <div className="flex items-center flex-wrap gap-2 mb-2.5 sm:mb-3">
                  <h1
                    className="font-display text-[1.75rem] sm:text-4xl lg:text-[2.5rem] 2xl:text-5xl font-black leading-[1.15] tracking-tight bg-gradient-to-r from-[#6A99EC] via-[#AD8CC8] to-[#F19476] bg-clip-text text-transparent"
                    style={{ textWrap: 'balance' }}
                  >
                    {isBarcodeConsumerMode && selectedStore?.name
                      ? `Selamat Datang di ${selectedStore.name}`
                      : 'Hallo Ayah Bunda!'}
                  </h1>
                  <WavingHandHeartIcon className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 -mt-0.5" />
                </div>

                <p className="text-sm sm:text-base lg:text-lg text-[#243447] font-medium leading-relaxed max-w-2xl mb-5 sm:mb-6">
                  {isBarcodeConsumerMode && selectedStore?.name
                    ? `Temukan produk perlengkapan bayi terbaik di ${selectedStore.name} dengan informasi lengkap dan bantuan perbandingan cerdas AI.`
                    : 'Temukan produk terbaik untuk buah hati tercinta dengan informasi lengkap dan bantuan perbandingan cerdas AI.'}
                </p>

                {/* 3 MAIN INTERACTIVE PASTEL FEATURE BUTTONS */}
                <div className="space-y-3 sm:space-y-3.5 mb-5 sm:mb-6">
                  {/* 1. Bandingkan Produk (Soft Pastel Sky Blue) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('compare')}
                      className="group w-full min-h-[60px] sm:min-h-[66px] pl-4 sm:pl-5 pr-10 sm:pr-11 py-2.5 rounded-full bg-gradient-to-r from-[#EBF5FF] via-[#E1F0FF] to-[#EEF7FF] hover:from-[#E0EFFF] hover:to-[#E5F2FF] active:scale-[0.99] border-2 border-[#BFE0FA] shadow-[0_6px_16px_rgba(120,175,235,0.22),inset_0_2px_0_rgba(255,255,255,0.9)] flex items-center justify-between gap-3 text-left transition-all duration-150 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <CompareScaleBadgeIcon className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 group-hover:scale-105 transition-transform" />
                        <span className="font-display text-[15px] sm:text-lg font-extrabold text-[#1D2D44] leading-snug">
                          Bandingkan Produk
                        </span>
                      </div>
                      <PandaCharacterBadge className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 group-hover:rotate-6 transition-transform" />
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="compare"
                      positionClass="top-1.5 right-2.5"
                    />
                  </div>

                  {/* 2. Dapatkan Rekomendasi (Soft Pastel Butter Yellow) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('recommend')}
                      className="group w-full min-h-[60px] sm:min-h-[66px] pl-4 sm:pl-5 pr-10 sm:pr-11 py-2.5 rounded-full bg-gradient-to-r from-[#FFFCEB] via-[#FFF6CE] to-[#FFF9DE] hover:from-[#FFF7D6] hover:to-[#FFF2BE] active:scale-[0.99] border-2 border-[#F5DC93] shadow-[0_6px_16px_rgba(235,195,95,0.22),inset_0_2px_0_rgba(255,255,255,0.9)] flex items-center justify-between gap-3 text-left transition-all duration-150 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <MagicWandStarIcon className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 group-hover:scale-105 transition-transform" />
                        <span className="font-display text-[15px] sm:text-lg font-extrabold text-[#1D2D44] leading-snug">
                          Dapatkan Rekomendasi
                        </span>
                      </div>
                      <StarCharacterBadge
                        variant="yellow"
                        className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 group-hover:rotate-6 transition-transform"
                      />
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="recommend"
                      positionClass="top-1.5 right-2.5"
                    />
                  </div>

                  {/* 3. Lihat Informasi Lengkap (Soft Pastel Blush Pink) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick('info')}
                      className="group w-full min-h-[60px] sm:min-h-[66px] pl-4 sm:pl-5 pr-10 sm:pr-11 py-2.5 rounded-full bg-gradient-to-r from-[#FFF1F6] via-[#FFE5EE] to-[#FFF0F5] hover:from-[#FFE4EE] hover:to-[#FFD9E7] active:scale-[0.99] border-2 border-[#F7C5D6] shadow-[0_6px_16px_rgba(235,145,175,0.20),inset_0_2px_0_rgba(255,255,255,0.9)] flex items-center justify-between gap-3 text-left transition-all duration-150 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <StoryBookHeartIcon className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 group-hover:scale-105 transition-transform" />
                        <span className="font-display text-[15px] sm:text-lg font-extrabold text-[#1D2D44] leading-snug">
                          Lihat Informasi Lengkap
                        </span>
                      </div>
                      <StarCharacterBadge
                        variant="lavender"
                        className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 group-hover:-rotate-6 transition-transform"
                      />
                    </button>
                    <TrialInfoBadge
                      enabled={isPriorityLockedByTrial}
                      featureKey="info"
                      positionClass="top-1.5 right-2.5"
                    />
                  </div>
                </div>
              </div>

              {blockedWarning && (
                <div className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Akses Toko Dibatasi</p>
                    <p className="mt-0.5">{blockedWarning}</p>
                  </div>
                </div>
              )}

              {/* MAIN MENU CHOICES (Warm Peach Consumer Card + Pastel Staff Card) */}
              <div className="space-y-3">
                <div className={`grid grid-cols-1 ${isBarcodeConsumerMode ? '' : 'sm:grid-cols-2'} gap-3.5`}>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => handleConsumerClick()}
                      className={`group relative w-full h-full flex items-center justify-between gap-3 text-left pl-4 pr-9 py-4 sm:pl-5 sm:pr-10 sm:py-5 rounded-[24px] border-2 transition-all duration-150 min-h-[88px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F5B082]/50 ${
                        selectedStore?.isSubscriptionValid
                          ? 'bg-gradient-to-r from-[#FFD6B6] via-[#FFCBA5] to-[#FFDCC2] hover:brightness-[0.98] active:scale-[0.99] text-[#2A221D] border-[#F8B687] shadow-[0_8px_20px_rgba(244,165,115,0.24),inset_0_2px_0_rgba(255,255,255,0.65)]'
                          : 'bg-slate-200 border-slate-300 text-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                            selectedStore?.isSubscriptionValid ? 'bg-white/95' : 'bg-white/70'
                          }`}
                        >
                          <PastelBagHeartIcon className="w-7 h-7" />
                        </span>
                        <div className="min-w-0">
                          <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                            {isBarcodeConsumerMode ? 'Mulai Belanja Sekarang' : 'Mulai Belanja · Konsumen'}
                          </span>
                          <span
                            className={`block text-xs sm:text-sm mt-0.5 leading-snug ${
                              selectedStore?.isSubscriptionValid ? 'text-[#5A4235]' : 'text-slate-600'
                            }`}
                          >
                            {selectedStore?.name
                              ? `Buka katalog ${selectedStore.name} & AI`
                              : 'Tanpa login. Buka katalog & AI'}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 shrink-0 opacity-85 group-hover:translate-x-1 transition-transform" />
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
                        className={`group relative w-full h-full flex items-center justify-between gap-3 text-left pl-4 pr-9 py-4 sm:pl-5 sm:pr-10 sm:py-5 rounded-[24px] border-2 transition-all duration-150 min-h-[88px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63DC]/30 ${
                          selectedStore?.isSubscriptionValid
                            ? 'bg-gradient-to-r from-[#F4F8FF] to-[#EBF3FF] hover:from-[#EAF2FF] hover:to-[#DFECFF] active:scale-[0.99] text-[#173252] border-[#C5DDF7] shadow-[0_6px_16px_rgba(120,165,220,0.16),inset_0_2px_0_rgba(255,255,255,0.9)]'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-12 h-12 rounded-2xl bg-[#1A3B66] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <Lock className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                              Pegawai Toko
                            </span>
                            <span className="block text-xs sm:text-sm text-[#425A75] mt-0.5 leading-snug">
                              Kelola produk, stok &amp; iklan
                            </span>
                          </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-[#425A75] shrink-0 group-hover:translate-x-1 transition-transform" />
                      </button>
                      <TrialInfoBadge
                        enabled={isPriorityLockedByTrial}
                        featureKey="staff_portal"
                        positionClass="top-2 right-2"
                      />
                    </div>
                  )}
                </div>

                {/* ORDERAN PRIORITAS MENU ENTRY ON BERANDA */}
                {!isBarcodeConsumerMode && (
                  <div className="space-y-2">
                    <div className="relative">
                      <button
                        type="button"
                        disabled={!isBarcodeUnlocked && !isPriorityLockedByTrial}
                        aria-disabled={!isBarcodeUnlocked}
                        onClick={() => {
                          if (isPriorityLockedByTrial) {
                            setPriorityLockedNotice(
                              'Fitur Orderan Prioritas terkunci pada mode Trial Account.'
                            );
                            return;
                          }
                          if (!isBarcodeUnlocked) return;
                          setPriorityLockedNotice('');
                          setBarcodeModalOpen(true);
                        }}
                        className={`group w-full flex items-center justify-between gap-3.5 pl-4 pr-10 py-3.5 sm:pl-5 sm:pr-11 rounded-[22px] border-2 transition-all ${
                          isBarcodeUnlocked
                            ? 'bg-white/95 hover:bg-[#F3F9FF] border-[#CBE4FA] text-[#173252] cursor-pointer shadow-[0_4px_12px_rgba(125,175,225,0.14)]'
                            : 'bg-slate-100/90 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 text-left min-w-0">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isBarcodeUnlocked
                                ? 'bg-[#E3F1FF] text-[#1D63DC]'
                                : 'bg-slate-200 text-slate-400'
                            }`}
                          >
                            {isPriorityLockedByTrial ? (
                              <Lock className="w-5 h-5" />
                            ) : (
                              <QrCode className="w-5 h-5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span
                              className={`block font-display text-sm sm:text-base font-extrabold ${
                                isBarcodeUnlocked ? 'text-[#173252]' : 'text-slate-500'
                              }`}
                            >
                              Orderan Prioritas {!isBarcodeUnlocked && '(Terkunci)'}
                            </span>
                            <span
                              className={`block text-xs truncate ${
                                isBarcodeUnlocked ? 'text-[#4B617A]' : 'text-slate-500'
                              }`}
                            >
                              {isPriorityLockedByTrial
                                ? 'Terkunci pada mode Trial Account'
                                : isBarcodeUnlocked
                                  ? 'Barcode permanen toko untuk Orderan Prioritas (+Rp 10.000)'
                                  : 'Lakukan register toko ke Pengembang untuk membuka Orderan Prioritas'}
                            </span>
                          </div>
                        </div>
                        {isBarcodeUnlocked ? (
                          <ArrowRight className="w-5 h-5 text-[#4B617A] group-hover:text-[#1D63DC] group-hover:translate-x-0.5 transition-all shrink-0" />
                        ) : (
                          <Lock className="w-5 h-5 text-slate-400 shrink-0" />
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
            </div>
          </div>
        </div>

        {/* Right Hero Image */}
        {!replaceHeroBabyImage && (
          <div className="lg:col-span-5 flex">
            <div className="relative w-full rounded-[34px] bg-white/92 p-2.5 sm:p-3.5 shadow-[0_14px_40px_rgba(120,170,220,0.18)] border border-white flex">
              <div className="relative w-full rounded-[26px] overflow-hidden border-2 border-dashed border-[#B7D7F2] bg-[#EBF3FA] min-h-[240px] sm:min-h-[300px] lg:min-h-full">
                <img
                  src={HERO_IMAGE_URL}
                  alt="Suasana toko perlengkapan bayi modern dengan produk ramah anak"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-slate-900/75 via-slate-900/35 to-transparent text-white">
                  {selectedStore && (
                    <p className="text-xs sm:text-sm font-medium text-sky-100">{selectedStore.name}</p>
                  )}
                  <p className="text-base sm:text-lg 2xl:text-xl font-display font-bold mt-0.5">
                    Belanja lebih tenang, informasi produk jelas dan terpercaya.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* VERY BOTTOM BANNER IMAGE ADS (Baris 1-10 Banner Gambar) */}
      {hasBottomBanners && <HomeAdBannerBar banners={homeAds.banners} />}

      {/* ORDERAN PRIORITAS MODAL */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="barcode-modal-title"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-sky-100 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h2 id="barcode-modal-title" className="font-display text-lg sm:text-xl font-bold text-slate-900">
                  Orderan Prioritas
                </h2>
                <p className="text-xs text-slate-600">
                  {selectedStore?.name || 'Smart Baby Assistant'} · Biaya tambahan Rp 10.000
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeModalOpen(false)}
                aria-label="Tutup menu Orderan Prioritas"
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-center">
              <div className="mx-auto w-56 h-56 rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Orderan Prioritas ${selectedStore?.name || 'Smart Baby Assistant'}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300" />
                )}
              </div>

              <div className="bg-[#F8FBFE] rounded-xl border border-sky-100 px-3.5 py-2.5 text-left space-y-1">
                <p className="text-[11px] font-medium text-slate-500">
                  Tautan Web Browser Orderan Prioritas (+Rp 10.000 di struk pesanan)
                </p>
                <p className="font-mono text-xs text-[#0F4C81] break-all select-all">
                  {storeBrowserUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!qrDataUrl || downloadingQr}
                  onClick={handleDownloadBarcode}
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-white hover:bg-sky-50 border-2 border-[#1D63DC] text-[#1D63DC] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{downloadingQr ? 'Mengunduh...' : 'Download Barcode'}</span>
                </button>

                <a
                  href={storeBrowserUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Buka Orderan Prioritas</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
