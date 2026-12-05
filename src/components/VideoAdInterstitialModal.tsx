import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { AdVideoRecord } from '../types';

interface VideoAdInterstitialModalProps {
  open: boolean;
  videos: AdVideoRecord[];
  skipDelaySeconds: 5 | 10;
  contextLabel?: string;
  onComplete: () => void;
}

export const VideoAdInterstitialModal: React.FC<VideoAdInterstitialModalProps> = ({
  open,
  videos,
  skipDelaySeconds,
  contextLabel = 'Sponsor Smart Baby Assistant',
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(skipDelaySeconds);
  const [muted, setMuted] = useState(false);
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const [videoOrientation, setVideoOrientation] = useState<'portrait' | 'landscape' | 'square'>(
    'portrait',
  );

  useEffect(() => {
    if (!open) return;
    setCurrentIndex(0);
    setSecondsLeft(skipDelaySeconds);
    setMuted(false);
    setNeedsSoundTap(false);
    setVideoOrientation('portrait');
  }, [open, skipDelaySeconds]);

  useEffect(() => {
    if (!open || videos.length === 0) return;
    if (secondsLeft <= 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, videos.length, secondsLeft]);

  const activeVideo =
    videos.length > 0 ? videos[currentIndex % videos.length] : null;

  useEffect(() => {
    if (!open || !activeVideo) return;
    setVideoOrientation('portrait');
    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    videoEl.muted = muted;

    const attemptPlay = async () => {
      try {
        await videoEl.play();
      } catch {
        if (cancelled) return;
        videoEl.muted = true;
        setMuted(true);
        setNeedsSoundTap(true);
        try {
          await videoEl.play();
        } catch {
          // Wait for user interaction if browser blocks playback completely
        }
      }
    };

    attemptPlay();
    return () => {
      cancelled = true;
    };
  }, [open, activeVideo?.id, activeVideo?.videoUrl]);

  if (!open || !activeVideo) return null;

  const canSkip = secondsLeft <= 0;

  const toggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    setNeedsSoundTap(false);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const stageSizeClass =
    videoOrientation === 'landscape'
      ? 'w-full max-w-[96vw] sm:max-w-[min(94vw,1180px)] 2xl:max-w-[1480px] aspect-video max-h-[88dvh] rounded-2xl sm:rounded-[30px]'
      : videoOrientation === 'square'
        ? 'w-full max-w-[94vw] sm:max-w-[min(90vw,78dvh)] aspect-square max-h-[88dvh] rounded-2xl sm:rounded-[30px]'
        : 'w-full h-[100dvh] sm:h-[90dvh] sm:w-auto sm:max-w-[min(92vw,calc(90dvh*9/16))] 2xl:max-w-[min(90vw,640px)] sm:aspect-[9/16] sm:rounded-[30px]';

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 2xl:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Tayangan Iklan Video"
    >
      {/* Adaptive stage frames portrait (9:16), square (1:1), and widescreen (16:9) video ads proportionally on every viewport */}
      <div
        className={`relative bg-black sm:border sm:border-white/15 overflow-hidden flex items-center justify-center shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${stageSizeClass}`}
      >
        <video
          ref={videoRef}
          key={`${activeVideo.id}-${currentIndex}`}
          src={activeVideo.videoUrl}
          autoPlay
          playsInline
          muted={muted}
          loop={videos.length === 1}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (!vid.videoWidth || !vid.videoHeight) return;
            const ratio = vid.videoWidth / vid.videoHeight;
            if (ratio > 1.18) {
              setVideoOrientation('landscape');
            } else if (ratio < 0.85) {
              setVideoOrientation('portrait');
            } else {
              setVideoOrientation('square');
            }
          }}
          onEnded={() => {
            if (videos.length > 1) {
              setCurrentIndex((prev) => (prev + 1) % videos.length);
            }
          }}
          className="w-full h-full object-contain bg-black"
        />

        {/* Top overlay controls */}
        <div className="absolute inset-x-0 top-0 p-2.5 sm:p-4 2xl:p-5 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 max-w-full sm:max-w-[55%] space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] 2xl:text-xs font-bold text-white border border-white/15 max-w-full">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">
                {activeVideo.brandName ? `Iklan · ${activeVideo.brandName}` : 'Iklan Sponsor'}
              </span>
            </span>
            <p className="text-[11px] 2xl:text-xs text-white/80 font-medium pl-0.5 truncate">
              {contextLabel}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? 'Aktifkan suara iklan' : 'Bisukan suara iklan'}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/20 text-xs 2xl:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-md"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {needsSoundTap || muted ? 'Aktifkan Suara' : 'Suara Aktif'}
              </span>
            </button>

            {canSkip ? (
              <button
                type="button"
                onClick={onComplete}
                className="min-h-[38px] sm:min-h-[42px] px-3.5 sm:px-4 py-1.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.04] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-xs sm:text-sm 2xl:text-base inline-flex items-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(253,230,138,0.45)] btn-pastel-spring whitespace-nowrap"
              >
                <span>Skip Iklan</span>
                <FastForward className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <div
                aria-live="polite"
                className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-white/20 text-white/95 font-display font-bold text-xs 2xl:text-sm inline-flex items-center gap-1.5 tabular-nums backdrop-blur-md whitespace-nowrap"
              >
                <span>Skip {secondsLeft} dtk</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom indicator */}
        <div className="absolute inset-x-0 bottom-0 px-3 sm:px-4 py-2.5 sm:py-3.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex items-center justify-between gap-2 text-[11px] 2xl:text-xs text-white/85">
          <span className="truncate">
            {videos.length > 1
              ? `Video ${(currentIndex % videos.length) + 1} dari ${videos.length}`
              : 'Tayangan Iklan Toko'}
          </span>
          <span className="font-mono text-[10px] 2xl:text-xs text-white/70 whitespace-nowrap">
            {canSkip ? 'Klik "Skip Iklan" untuk lanjut' : `Mohon tunggu ${secondsLeft} dtk`}
          </span>
        </div>
      </div>
    </div>
  );
};
