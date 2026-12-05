import React, { useEffect, useRef, useState } from 'react';
import type { AdVideoRecord } from '../types';

interface HomeAdVideoBarProps {
  videos: AdVideoRecord[];
  ariaLabel: string;
}

export const HomeAdVideoBar: React.FC<HomeAdVideoBarProps> = ({ videos, ariaLabel }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCurrentIndex(0);
  }, [videos]);

  const safeIndex = videos.length > 0 ? currentIndex % videos.length : 0;
  const currentVideo = videos[safeIndex];

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !currentVideo) return;

    let cancelled = false;

    const unlockSoundOnGesture = () => {
      const vid = videoRef.current;
      if (!vid) return;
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
        // Browser autoplay policy blocked unmuted playback before first interaction:
        // play silently and unmute automatically on the very first touch/click/keypress.
        el.muted = true;
        try {
          await el.play();
        } catch {
          // ignore if still blocked
        }
        const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown', 'click'];
        const handler = () => {
          unlockSoundOnGesture();
          for (const ev of events) {
            window.removeEventListener(ev, handler);
          }
        };
        for (const ev of events) {
          window.addEventListener(ev, handler, { once: true, passive: true });
        }
      }
    };

    startPlayback();

    return () => {
      cancelled = true;
    };
  }, [currentVideo]);

  if (videos.length === 0 || !currentVideo) return null;

  const handleEnded = () => {
    setCurrentIndex((prev) => (prev + 1) % videos.length);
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
          loop={videos.length === 1}
          onEnded={videos.length > 1 ? handleEnded : undefined}
          className="w-full h-full object-contain bg-black"
        />

        {videos.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 z-10 pointer-events-auto">
            {videos.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Putar video ${idx + 1}`}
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
