import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AdBannerRecord } from '../types';

interface HomeAdBannerBarProps {
  banners: AdBannerRecord[];
}

export const HomeAdBannerBar: React.FC<HomeAdBannerBarProps> = ({ banners }) => {
  const { t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setCurrentIndex(0);
  }, [banners]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [banners]);

  if (banners.length === 0) return null;

  const safeIndex = currentIndex % banners.length;
  const currentBanner = banners[safeIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % banners.length);
  };

  return (
    <section aria-label={t('ad.bannerTag')} className="w-full animate-pastel-enter">
      <div className="w-full max-w-5xl 2xl:max-w-7xl mx-auto rounded-3xl overflow-hidden border border-sky-200 bg-white/95 shadow-[0_14px_36px_rgba(148,163,184,0.18)] relative group">
        <div className="relative w-full aspect-[16/9] sm:aspect-[16/7] lg:aspect-[16/6] bg-gradient-to-br from-[#F0F9FF] via-[#F0FDF4] to-[#FFFBEB] flex items-center justify-center">
          <img
            key={`${currentBanner.id}-${currentBanner.imageUrl}`}
            src={currentBanner.imageUrl}
            alt={`${t('ad.bannerTag')} ${safeIndex + 1}`}
            className="w-full h-full object-contain transition-opacity duration-300"
          />

          {banners.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Prev"
                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shadow-sm btn-pastel-spring"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next"
                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shadow-sm btn-pastel-spring"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute inset-x-0 bottom-2.5 sm:bottom-3 flex items-center justify-center gap-2">
                {banners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`${t('ad.bannerTag')} ${idx + 1}`}
                    className={`h-2.5 rounded-full transition-all cursor-pointer shadow-xs ${
                      idx === safeIndex ? 'w-7 bg-[#0284C7] ring-2 ring-white/90' : 'w-2.5 bg-slate-400/75 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
