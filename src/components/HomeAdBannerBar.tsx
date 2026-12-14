import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AdBannerRecord } from '../types';
import { interleaveAdsFairlyByBrand, resolveRecordBrandKey } from '../utils/adBrandUtils';

interface HomeAdBannerBarProps {
  banners: AdBannerRecord[];
  storeId?: number | null;
}

export const HomeAdBannerBar: React.FC<HomeAdBannerBarProps> = ({ banners, storeId }) => {
  const { t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedBannerKeys, setFailedBannerKeys] = useState<Record<string, boolean>>({});
  const scopeKey = `banner_${storeId || 'global'}`;
  const advancedScopeRef = useRef<string | null>(null);

  const orderedBanners = useMemo(() => {
    const deduped = new Map<string, AdBannerRecord>();
    for (const banner of banners) {
      if (!banner?.imageUrl) continue;
      deduped.set(`${resolveRecordBrandKey(banner)}::${banner.slotNumber}`, banner);
    }
    return interleaveAdsFairlyByBrand(Array.from(deduped.values()), {
      scopeKey,
      advanceRotation: false,
    });
  }, [banners, scopeKey]);

  const distinctBrandCount = useMemo(
    () => new Set(orderedBanners.map((b) => resolveRecordBrandKey(b))).size,
    [orderedBanners]
  );

  // Advance leading brand offset once per mount/store scope when multiple brands exist
  useEffect(() => {
    if (distinctBrandCount <= 1) return;
    if (advancedScopeRef.current === scopeKey) return;
    advancedScopeRef.current = scopeKey;
    interleaveAdsFairlyByBrand(orderedBanners, {
      scopeKey,
      advanceRotation: true,
    });
  }, [distinctBrandCount, orderedBanners, scopeKey]);

  const playableBanners = useMemo(() => {
    const valid = orderedBanners.filter(
      (b) => !failedBannerKeys[`${b.id}::${b.imageUrl}`]
    );
    return valid.length > 0 ? valid : orderedBanners;
  }, [orderedBanners, failedBannerKeys]);

  useEffect(() => {
    setCurrentIndex((prev) => (prev >= playableBanners.length ? 0 : prev));
  }, [playableBanners.length]);

  useEffect(() => {
    if (playableBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % playableBanners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [playableBanners.length]);

  if (playableBanners.length === 0) return null;

  const safeIndex = currentIndex % playableBanners.length;
  const currentBanner = playableBanners[safeIndex];
  const currentBannerErrorKey = `${currentBanner.id}::${currentBanner.imageUrl}`;
  const isCurrentBroken = Boolean(failedBannerKeys[currentBannerErrorKey]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + playableBanners.length) % playableBanners.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % playableBanners.length);
  };

  return (
    <section aria-label={t('ad.bannerTag')} className="w-full animate-pastel-enter">
      <div className="w-full max-w-5xl 2xl:max-w-7xl mx-auto rounded-3xl overflow-hidden border border-sky-200 bg-white/95 shadow-[0_14px_36px_rgba(148,163,184,0.18)] relative group">
        <div className="relative w-full aspect-[16/9] sm:aspect-[16/7] lg:aspect-[16/6] bg-gradient-to-br from-[#F0F9FF] via-[#F0FDF4] to-[#FFFBEB] flex items-center justify-center">
          {!isCurrentBroken ? (
            <img
              key={currentBannerErrorKey}
              src={currentBanner.imageUrl}
              alt={
                currentBanner.brandName
                  ? `${currentBanner.brandName} — ${t('ad.bannerTag')} ${safeIndex + 1}`
                  : `${t('ad.bannerTag')} ${safeIndex + 1}`
              }
              onError={() => {
                setFailedBannerKeys((prev) =>
                  prev[currentBannerErrorKey]
                    ? prev
                    : { ...prev, [currentBannerErrorKey]: true }
                );
              }}
              className="w-full h-full object-contain transition-opacity duration-300"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 p-4 text-center text-[#64748B]">
              <ImageIcon className="w-8 h-8 text-sky-400" />
              <span className="text-xs font-semibold">
                {currentBanner.brandName || t('ad.bannerTag')}
              </span>
            </div>
          )}

          {currentBanner.brandName && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/65 backdrop-blur-md text-[11px] font-bold text-white border border-white/20 max-w-[calc(100%-1.5rem)]">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="break-words">{currentBanner.brandName}</span>
            </div>
          )}

          {playableBanners.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t('common.back')}
                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shadow-sm btn-pastel-spring"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label={t('ad.bannerTag')}
                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shadow-sm btn-pastel-spring"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute inset-x-0 bottom-2.5 sm:bottom-3 flex items-center justify-center gap-2">
                {playableBanners.map((b, idx) => (
                  <button
                    key={`${b.id}-${idx}`}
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
