import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  GitCompare,
  Info,
  Lock,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../constants/categories';
import type { HomeAdsPayload, StorePublicInfo } from '../types';
import { HomeAdBannerBar } from './HomeAdBannerBar';
import { HomeAdVideoBar } from './HomeAdVideoBar';
import { BabyMascotLogo } from './MockupIcons';

interface LandingViewProps {
  selectedStore: StorePublicInfo | null;
  homeAds: HomeAdsPayload;
  onSelectConsumer: () => void;
  onSelectStaff: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  selectedStore,
  homeAds,
  onSelectConsumer,
  onSelectStaff,
}) => {
  const [blockedWarning, setBlockedWarning] = useState('');

  const handleConsumerClick = () => {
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
    onSelectConsumer();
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

  const hasTopVideos = homeAds.topVideos.length > 0;
  const hasBottomVideos = homeAds.bottomVideos.length > 0;
  const hasBottomBanners = homeAds.banners.length > 0;
  const replaceHeroBabyImage = homeAds.hasAds;

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-8 lg:py-10 space-y-6 lg:space-y-8">
      {/* TOP VIDEO ADS SLOT (Baris 1-5, 16:9, Auto Sound) */}
      {hasTopVideos && (
        <section aria-label="Video Iklan Bagian Atas">
          <HomeAdVideoBar videos={homeAds.topVideos} ariaLabel="Video Iklan Beranda Atas" />
        </section>
      )}

      {/* MAIN HERO SECTION (Responsive across HP, Tablet, Windows Desktop & TV) */}
      <section
        className={`grid grid-cols-1 gap-6 lg:gap-8 items-stretch ${
          replaceHeroBabyImage ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
        }`}
      >
        <div
          className={`${
            replaceHeroBabyImage ? 'lg:col-span-1' : 'lg:col-span-7'
          } flex flex-col justify-between rounded-3xl border border-sky-200/80 bg-gradient-to-br from-[#EDF5FF] via-white to-[#E6F1FF] p-5 sm:p-8 lg:p-10 2xl:p-12 shadow-sm`}
        >
          <div>
            {/* Mascot Brand Lockup */}
            <div className="flex items-center gap-3.5 mb-5 sm:mb-6">
              <BabyMascotLogo className="w-11 h-11 sm:w-12 sm:h-12 2xl:w-14 2xl:h-14 shrink-0 drop-shadow-xs" />
              <div>
                <p className="font-display text-base sm:text-lg 2xl:text-xl font-bold text-[#0F4C81] leading-tight">
                  Smart Baby Assistant
                </p>
                <p className="text-xs sm:text-sm text-slate-600">
                  Belanja lebih pintar, untuk si kecil
                </p>
              </div>
            </div>

            <h1
              className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] 2xl:text-5xl font-extrabold text-slate-900 leading-[1.15] tracking-tight mb-3"
              style={{ textWrap: 'balance' }}
            >
              Hallo Ayah Bunda!
            </h1>
            <p className="text-sm sm:text-lg lg:text-xl 2xl:text-2xl text-slate-700 font-medium leading-relaxed max-w-3xl mb-6">
              Temukan produk terbaik untuk buah hati tercinta dengan informasi lengkap dan bantuan
              perbandingan cerdas AI.
            </p>

            {/* 3 Feature Rows */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 sm:mb-8">
              <div className="bg-white/90 rounded-2xl border border-sky-100 p-3.5 sm:p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-sky-100 text-[#1D63DC] flex items-center justify-center shrink-0">
                  <GitCompare className="w-5 h-5" />
                </span>
                <span className="text-sm 2xl:text-base font-semibold text-slate-800 leading-snug">
                  Bandingkan Produk
                </span>
              </div>

              <div className="bg-white/90 rounded-2xl border border-sky-100 p-3.5 sm:p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-blue-100 text-[#1D63DC] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </span>
                <span className="text-sm 2xl:text-base font-semibold text-slate-800 leading-snug">
                  Dapatkan Rekomendasi
                </span>
              </div>

              <div className="bg-white/90 rounded-2xl border border-sky-100 p-3.5 sm:p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-indigo-100 text-[#1D63DC] flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" />
                </span>
                <span className="text-sm 2xl:text-base font-semibold text-slate-800 leading-snug">
                  Lihat Informasi Lengkap
                </span>
              </div>
            </div>
          </div>

          {blockedWarning && (
            <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Akses Toko Dibatasi</p>
                <p className="mt-0.5">{blockedWarning}</p>
              </div>
            </div>
          )}

          {/* TWO BIG MENU CHOICES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={handleConsumerClick}
              className={`group relative flex flex-col justify-between text-left p-5 sm:p-6 2xl:p-8 rounded-2xl transition-all duration-150 min-h-[132px] 2xl:min-h-[164px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63DC]/40 ${
                selectedStore?.isSubscriptionValid
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] active:scale-[0.99] text-white shadow-md shadow-blue-900/15'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <span
                  className={`w-11 h-11 2xl:w-12 2xl:h-12 rounded-xl flex items-center justify-center ${
                    selectedStore?.isSubscriptionValid ? 'bg-white/20' : 'bg-white/70'
                  }`}
                >
                  <ShoppingBag className="w-6 h-6" />
                </span>
                <ArrowRight className="w-6 h-6 opacity-90 group-hover:translate-x-1 transition-transform" />
              </div>
              <div>
                <span className="block font-display text-lg sm:text-xl 2xl:text-2xl font-bold tracking-tight">
                  Mulai Sekarang · KONSUMEN
                </span>
                <span
                  className={`block text-xs sm:text-sm 2xl:text-base mt-1 leading-snug ${
                    selectedStore?.isSubscriptionValid ? 'text-sky-100' : 'text-slate-600'
                  }`}
                >
                  Tanpa login &amp; password. Buka katalog produk dan perbandingan AI.
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleStaffClick}
              className={`group relative flex flex-col justify-between text-left p-5 sm:p-6 2xl:p-8 rounded-2xl border transition-all duration-150 min-h-[132px] 2xl:min-h-[164px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63DC]/40 ${
                selectedStore?.isSubscriptionValid
                  ? 'bg-white hover:bg-sky-50/70 active:scale-[0.99] text-slate-900 border-sky-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <span className="w-11 h-11 2xl:w-12 2xl:h-12 rounded-xl bg-[#0F2744] text-white flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </span>
                <ArrowRight className="w-6 h-6 text-slate-400 group-hover:translate-x-1 transition-transform" />
              </div>
              <div>
                <span className="block font-display text-lg sm:text-xl 2xl:text-2xl font-bold tracking-tight">
                  PEGAWAI TOKO
                </span>
                <span className="block text-xs sm:text-sm 2xl:text-base text-slate-600 mt-1 leading-snug">
                  Masuk dengan User ID &amp; Password Toko. Kelola produk, stok &amp; iklan.
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Right Hero Image: Shown ONLY when neither ad videos nor ad banners are present */}
        {!replaceHeroBabyImage && (
          <div className="lg:col-span-5 flex">
            <div className="relative w-full rounded-3xl overflow-hidden border border-sky-200/80 bg-[#EBF3FA] min-h-[240px] sm:min-h-[300px] lg:min-h-full">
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
                <p className="text-base sm:text-lg 2xl:text-xl font-display font-semibold mt-0.5">
                  Belanja lebih tenang, informasi produk jelas dan terpercaya.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* BOTTOM VIDEO ADS SLOT (Baris 6-10, 16:9, Auto Sound) */}
      {hasBottomVideos && (
        <section aria-label="Video Iklan Bagian Bawah">
          <HomeAdVideoBar videos={homeAds.bottomVideos} ariaLabel="Video Iklan Beranda Bawah" />
        </section>
      )}

      {/* VERY BOTTOM BANNER IMAGE ADS (Baris 1-10 Banner Gambar) */}
      {hasBottomBanners && <HomeAdBannerBar banners={homeAds.banners} />}
    </main>
  );
};
