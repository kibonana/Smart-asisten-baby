import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { AdVideoRecord } from '../types';

interface HomeAdVideoBarProps {
  videos: AdVideoRecord[];
  ariaLabel: string;
}

export const HomeAdVideoBar: React.FC<HomeAdVideoBarProps> = ({ videos, ariaLabel }) => {
  const { t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedVideoIds, setFailedVideoIds] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const videosSignature = videos
    .map((v) => `${v.id}:${v.videoUrl}:${v.updatedAt}`)
    .join('|');

  useEffect(() => {
    setCurrentIndex(0);
    setFailedVideoIds({});
  }, [videosSignature]);

  const playableVideos = videos.filter((v) => !failedVideoIds[v.id]);
  const safeIndex = playableVideos.length > 0 ? currentIndex % playableVideos.length : 0;
  const currentVideo = playableVideos[safeIndex];
  const currentVideoId = currentVideo?.id ?? '';
  const currentVideoUrl = currentVideo?.videoUrl ?? '';

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !currentVideoId || !currentVideoUrl) return;

    let cancelled = false;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown', 'click'];
    let gestureHandler: (() => void) | null = null;

    const removeGestureListeners = () => {
      if (!gestureHandler) return;
      for (const ev of events) {
        window.removeEventListener(ev, gestureHandler);
      }
      gestureHandler = null;
    };

    const unlockSoundOnGesture = () => {
      const vid = videoRef.current;
      if (!vid || cancelled) return;
      vid.muted = false;
      vid.volume = 1;
      vid.play().catch(() => {});
    };

    const startPlayback = async () => {
      el.muted = false;
      el.volume = 1;
      try {
        await el.play();
      } catch {
        if (cancelled) return;
        el.muted = true;
        try {
          await el.play();
        } catch {
          // ignore if still blocked
        }
        gestureHandler = () => {
          unlockSoundOnGesture();
          removeGestureListeners();
        };
        for (const ev of events) {
          window.addEventListener(ev, gestureHandler, { once: true, passive: true });
        }
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
      removeGestureListeners();
    };
  }, [currentVideoId, currentVideoUrl]);

  if (playableVideos.length === 0 || !currentVideo) return null;

  const handleEnded = () => {
    setCurrentIndex((prev) => (prev + 1) % playableVideos.length);
  };

  const handleError = () => {
    setFailedVideoIds((prev) => ({ ...prev, [currentVideo.id]: true }));
    setCurrentIndex(0);
  };

  return (
    <div
      aria-label={ariaLabel}
      className="w-full max-w-5xl 2xl:max-w-7xl mx-auto rounded-3xl overflow-hidden border border-sky-200 bg-slate-950 shadow-[0_14px_36px_rgba(148,163,184,0.22)] relative animate-pastel-enter"
    >
      <div className="relative w-full aspect-video max-h-[75dvh] bg-slate-950 flex items-center justify-center">
        <video
          ref={videoRef}
          key={`${currentVideo.id}-${currentVideo.videoUrl}`}
          src={currentVideo.videoUrl}
          autoPlay
          playsInline
          preload="metadata"
          loop={playableVideos.length === 1}
          onPause={(e) => {
            const vid = e.currentTarget;
            if (!vid.ended) {
              vid.play().catch(() => {
                vid.muted = true;
                vid.play().catch(() => {});
              });
            }
          }}
          onEnded={playableVideos.length > 1 ? handleEnded : undefined}
          onError={handleError}
          className="w-full h-full object-contain bg-black"
        />

        {playableVideos.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 z-10 pointer-events-auto">
            {playableVideos.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`${t('ad.videoBarTag')} ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer shadow-xs ${
                  idx === safeIndex ? 'w-7 bg-white' : 'w-2.5 bg-white/50 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
