import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AdBannerRecord } from '../types';

interface HomeAdBannerBarProps {
  banners: AdBannerRecord[];
}

export const HomeAdBannerBar: React.FC<HomeAdBannerBarProps> = ({ banners }) => {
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
    <section aria-label="Iklan Banner Bawah" className="w-full">
      <div className="w-full max-w-5xl 2xl:max-w-6xl mx-auto rounded-3xl overflow-hidden border border-sky-200/80 bg-white shadow-sm relative group">
        <div className="relative w-full aspect-[16/7] sm:aspect-[16/6] bg-slate-100">
          <img
            key={`${currentBanner.id}-${currentBanner.imageUrl}`}
            src={currentBanner.imageUrl}
            alt={`Banner Promosi ${safeIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-300"
          />

          {banners.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Banner sebelumnya"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900/50 hover:bg-slate-900/75 text-white flex items-center justify-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Banner berikutnya"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900/50 hover:bg-slate-900/75 text-white flex items-center justify-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2">
                {banners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Tampilkan banner ${idx + 1}`}
                    className={`h-2.5 rounded-full transition-all cursor-pointer shadow-xs ${
                      idx === safeIndex ? 'w-7 bg-white' : 'w-2.5 bg-white/60 hover:bg-white/90'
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
