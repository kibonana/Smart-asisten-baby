import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import type { AdVideoRecord } from '../types';

const REWARDED_AD_COPY: Record<
  AppLanguage,
  {
    dialogAria: string;
    adPrefix: string;
    sponsorAd: string;
    watchingSubtitle: string;
    unmuteAria: string;
    muteAria: string;
    unmuteLabel: string;
    soundOnLabel: string;
    lockedNoSkip: string;
    remainingSec: (s: number) => string;
    playingAd: string;
    bottomHint: string;
    unlockedBadge: string;
    unlockedTitle: string;
    unlockedDesc: string;
    useAiNowBtn: string;
    saveLaterBtn: string;
    loadFailTitle: string;
    loadFailDesc: string;
  }
> = {
  id: {
    dialogAria: 'Tonton 1 Video Iklan untuk 1x Fitur AI',
    adPrefix: 'Iklan ·',
    sponsorAd: 'Iklan Sponsor',
    watchingSubtitle: 'Tonton 1 video sampai selesai · Tidak dapat di-skip',
    unmuteAria: 'Aktifkan suara iklan',
    muteAria: 'Bisukan suara iklan',
    unmuteLabel: 'Aktifkan Suara',
    soundOnLabel: 'Suara Aktif',
    lockedNoSkip: 'Tanpa Skip',
    remainingSec: (s) => `Sisa ${s} dtk`,
    playingAd: 'Memutar iklan...',
    bottomHint: 'Fitur 1x AI akan muncul otomatis setelah video selesai',
    unlockedBadge: '1 Video Iklan Selesai Diputar',
    unlockedTitle: 'Fitur 1x Menggunakan AI Telah Muncul!',
    unlockedDesc:
      'Klik tombol di bawah untuk menjalankan fitur AI 1x. Setelah digunakan, pengaturan akan kembali seperti semula.',
    useAiNowBtn: 'Gunakan 1x Fitur AI',
    saveLaterBtn: 'Kembali & Gunakan Nanti (1x)',
    loadFailTitle: 'Video Iklan Tidak Dapat Dimuat',
    loadFailDesc:
      'Perangkat tidak dapat memutar file video saat ini, namun akses 1x Fitur AI tetap dibuka untuk Anda.',
  },
  zh: {
    dialogAria: '观看 1 个广告视频解锁 1 次 AI 功能',
    adPrefix: '广告 ·',
    sponsorAd: '赞助广告',
    watchingSubtitle: '请完整观看 1 个视频 · 无法跳过',
    unmuteAria: '开启广告声音',
    muteAria: '静音广告',
    unmuteLabel: '开启声音',
    soundOnLabel: '声音已开启',
    lockedNoSkip: '不可跳过',
    remainingSec: (s) => `剩余 ${s} 秒`,
    playingAd: '广告播放中...',
    bottomHint: '视频播放结束后将自动出现 1 次 AI 功能按钮',
    unlockedBadge: '已完整观看 1 个广告视频',
    unlockedTitle: '1 次 AI 功能已解锁！',
    unlockedDesc: '点击下方按钮即可使用 1 次 AI 功能。使用后将恢复为需先看 1 个广告的初始状态。',
    useAiNowBtn: '立即使用 1 次 AI 功能',
    saveLaterBtn: '返回并稍后使用 (1x)',
    loadFailTitle: '无法加载广告视频',
    loadFailDesc: '当前设备无法播放此视频，但已为您开放 1 次 AI 功能。',
  },
  en: {
    dialogAria: 'Watch 1 Video Ad to Unlock 1x AI Feature',
    adPrefix: 'Ad ·',
    sponsorAd: 'Sponsored Ad',
    watchingSubtitle: 'Watch 1 full video to finish · Cannot be skipped',
    unmuteAria: 'Unmute ad audio',
    muteAria: 'Mute ad audio',
    unmuteLabel: 'Unmute',
    soundOnLabel: 'Sound On',
    lockedNoSkip: 'No Skip',
    remainingSec: (s) => `${s}s left`,
    playingAd: 'Playing ad...',
    bottomHint: 'The 1x AI feature will appear automatically when the video ends',
    unlockedBadge: '1 Video Ad Completed',
    unlockedTitle: '1x AI Feature Is Now Available!',
    unlockedDesc:
      'Tap the button below to run the AI feature once. Afterward, it resets so watching 1 video ad is required again.',
    useAiNowBtn: 'Use 1x AI Feature',
    saveLaterBtn: 'Return & Use Later (1x)',
    loadFailTitle: 'Unable to Load Video Ad',
    loadFailDesc:
      'This device could not play the video file, so 1x AI access has been unlocked for you.',
  },
  pt: {
    dialogAria: 'Assista 1 Anúncio em Vídeo para 1x Recurso de IA',
    adPrefix: 'Anúncio ·',
    sponsorAd: 'Anúncio Patrocinado',
    watchingSubtitle: 'Assista 1 vídeo completo · Não pode ser pulado',
    unmuteAria: 'Ativar som do anúncio',
    muteAria: 'Silenciar som do anúncio',
    unmuteLabel: 'Ativar Som',
    soundOnLabel: 'Som Ativo',
    lockedNoSkip: 'Sem Pular',
    remainingSec: (s) => `Restam ${s}s`,
    playingAd: 'Reproduzindo...',
    bottomHint: 'O recurso 1x IA aparecerá automaticamente ao fim do vídeo',
    unlockedBadge: '1 Anúncio em Vídeo Concluído',
    unlockedTitle: 'Recurso 1x IA Desbloqueado!',
    unlockedDesc:
      'Toque no botão abaixo para usar a IA 1x. Depois, o sistema volta ao normal exigindo 1 anúncio.',
    useAiNowBtn: 'Usar 1x Recurso de IA',
    saveLaterBtn: 'Voltar e Usar Depois (1x)',
    loadFailTitle: 'Não Foi Possível Carregar o Vídeo',
    loadFailDesc:
      'O vídeo não pôde ser reproduzido neste aparelho, mas o acesso 1x IA foi liberado.',
  },
  ms: {
    dialogAria: 'Tonton 1 Iklan Video untuk 1x Ciri AI',
    adPrefix: 'Iklan ·',
    sponsorAd: 'Iklan Tajaan',
    watchingSubtitle: 'Tonton 1 video hingga tamat · Tidak boleh dilangkau',
    unmuteAria: 'Aktifkan bunyi iklan',
    muteAria: 'Bisukan bunyi iklan',
    unmuteLabel: 'Aktifkan Bunyi',
    soundOnLabel: 'Bunyi Aktif',
    lockedNoSkip: 'Tiada Langkau',
    remainingSec: (s) => `Baki ${s}s`,
    playingAd: 'Memainkan iklan...',
    bottomHint: 'Ciri 1x AI akan muncul automatik selepas video tamat',
    unlockedBadge: '1 Iklan Video Selesai Ditonton',
    unlockedTitle: 'Ciri 1x Menggunakan AI Kini Tersedia!',
    unlockedDesc:
      'Tekan butang di bawah untuk guna AI 1x. Selepas itu, ia kembali ke tetapan asal dan perlu tonton 1 iklan lagi.',
    useAiNowBtn: 'Gunakan 1x Ciri AI',
    saveLaterBtn: 'Kembali & Guna Nanti (1x)',
    loadFailTitle: 'Iklan Video Tidak Dapat Dimuatkan',
    loadFailDesc:
      'Peranti tidak dapat memainkan fail video ini, tetapi akses 1x AI tetap dibuka untuk anda.',
  },
};

interface RewardedAiVideoModalProps {
  open: boolean;
  videos: AdVideoRecord[];
  onVideoShown?: (video: AdVideoRecord) => void;
  onUseAiNow: () => void;
  onKeepRewardAndClose: () => void;
}

export const RewardedAiVideoModal: React.FC<RewardedAiVideoModalProps> = ({
  open,
  videos,
  onVideoShown,
  onUseAiNow,
  onKeepRewardAndClose,
}) => {
  const { language } = useI18n();
  const ui = REWARDED_AD_COPY[language] || REWARDED_AD_COPY.id;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);
  const mutedRef = useRef(false);
  const failedKeysRef = useRef<Record<string, boolean>>({});
  const recordedImpressionRef = useRef(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const [videoFinished, setVideoFinished] = useState(false);
  const [allVideosFailed, setAllVideosFailed] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [videoOrientation, setVideoOrientation] = useState<'portrait' | 'landscape' | 'square'>(
    'portrait'
  );

  useEffect(() => {
    if (!open) {
      finishedRef.current = false;
      return;
    }
    finishedRef.current = false;
    mutedRef.current = false;
    failedKeysRef.current = {};
    recordedImpressionRef.current = false;
    setCurrentIndex(0);
    setMuted(false);
    setNeedsSoundTap(false);
    setVideoFinished(false);
    setAllVideosFailed(false);
    setRemainingSeconds(null);
    setProgressPct(0);
    setVideoOrientation('portrait');
  }, [open, videos]);

  const activeVideo =
    videos.length > 0 && currentIndex < videos.length ? videos[currentIndex] : null;
  const activeVideoId = activeVideo?.id ?? '';
  const activeVideoUrl = activeVideo?.videoUrl ?? '';

  const markVideoCompleted = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setProgressPct(100);
    setRemainingSeconds(0);
    setVideoFinished(true);
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
      } catch {
        // Ignore media teardown errors
      }
    }
  }, []);

  const attemptPlayback = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || !open || !activeVideoUrl || finishedRef.current) return;

    vid.setAttribute('playsinline', 'true');
    vid.setAttribute('webkit-playsinline', 'true');
    vid.muted = mutedRef.current;

    try {
      if (vid.paused && !vid.ended) {
        await vid.play();
      }
    } catch {
      if (!videoRef.current || finishedRef.current) return;
      mutedRef.current = true;
      vid.muted = true;
      setMuted(true);
      setNeedsSoundTap(true);
      try {
        if (!vid.ended) {
          await vid.play();
        }
      } catch {
        // Wait for user tap if autoplay blocked completely
      }
    }
  }, [open, activeVideoUrl]);

  useEffect(() => {
    if (!open || !activeVideoId || !activeVideoUrl || videoFinished || allVideosFailed) return;
    setRemainingSeconds(null);
    setProgressPct(0);
    setVideoOrientation('portrait');
    void attemptPlayback();
  }, [open, activeVideoId, activeVideoUrl, videoFinished, allVideosFailed, attemptPlayback]);

  // Watchdog: keeps unskippable video playing smoothly and detects completion reliably on Android/iOS
  useEffect(() => {
    if (!open || videoFinished || allVideosFailed || !activeVideoUrl) return;
    let nearEndTicks = 0;

    const timer = window.setInterval(() => {
      const vid = videoRef.current;
      if (!vid || finishedRef.current) return;

      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        const rem = Math.max(0, Math.ceil(vid.duration - vid.currentTime));
        const pct = Math.min(100, Math.max(0, (vid.currentTime / vid.duration) * 100));
        setRemainingSeconds(rem);
        setProgressPct(pct);
      }

      if (vid.ended) {
        nearEndTicks = 0;
        markVideoCompleted();
        return;
      }

      if (
        Number.isFinite(vid.duration) &&
        vid.duration > 0.5 &&
        vid.currentTime >= vid.duration - 0.12
      ) {
        nearEndTicks += 1;
        if (nearEndTicks >= 2) {
          nearEndTicks = 0;
          markVideoCompleted();
          return;
        }
      } else {
        nearEndTicks = 0;
      }

      if (vid.paused && vid.readyState >= 2) {
        void attemptPlayback();
      }
    }, 300);

    return () => window.clearInterval(timer);
  }, [open, videoFinished, allVideosFailed, activeVideoUrl, attemptPlayback, markVideoCompleted]);

  if (!open) return null;

  const toggleSound = () => {
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    setNeedsSoundTap(false);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (videoRef.current.paused && !videoRef.current.ended && !finishedRef.current) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleVideoError = () => {
    if (!activeVideo) {
      setAllVideosFailed(true);
      return;
    }
    const brokenKey = `${activeVideo.id}::${activeVideo.videoUrl}`;
    const nextFailed = { ...failedKeysRef.current, [brokenKey]: true };
    failedKeysRef.current = nextFailed;

    for (let step = 1; step < videos.length; step += 1) {
      const candidateIdx = (currentIndex + step) % videos.length;
      const candidate = videos[candidateIdx];
      if (!nextFailed[`${candidate.id}::${candidate.videoUrl}`]) {
        setCurrentIndex(candidateIdx);
        return;
      }
    }

    setAllVideosFailed(true);
  };

  const stageSizeClass =
    videoFinished || allVideosFailed
      ? 'w-full max-w-md rounded-3xl'
      : videoOrientation === 'landscape'
        ? 'w-full max-w-[96vw] sm:max-w-[min(94vw,1180px)] 2xl:max-w-[1480px] aspect-video max-h-[88dvh] rounded-2xl sm:rounded-[30px]'
        : videoOrientation === 'square'
          ? 'w-full max-w-[94vw] sm:max-w-[min(90vw,78dvh)] aspect-square max-h-[88dvh] rounded-2xl sm:rounded-[30px]'
          : 'w-full h-[100dvh] sm:h-[90dvh] sm:w-auto sm:max-w-[min(92vw,calc(90dvh*9/16))] 2xl:max-w-[min(90vw,640px)] sm:aspect-[9/16] sm:rounded-[30px]';

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 2xl:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={ui.dialogAria}
    >
      {videoFinished || allVideosFailed ? (
        <div className="bg-white rounded-3xl max-w-md w-full border border-sky-200 shadow-[0_24px_70px_rgba(0,0,0,0.45)] overflow-hidden animate-pastel-enter">
          <div className="px-6 py-5 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200/80 text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex items-center justify-center mx-auto">
              {allVideosFailed ? (
                <AlertCircle className="w-7 h-7 text-amber-600" />
              ) : (
                <CheckCircle2 className="w-7 h-7 text-emerald-600" />
              )}
            </div>
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{allVideosFailed ? ui.loadFailTitle : ui.unlockedBadge}</span>
            </p>
          </div>

          <div className="p-6 text-center space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#1E293B] leading-snug">
              {allVideosFailed ? ui.loadFailTitle : ui.unlockedTitle}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              {allVideosFailed ? ui.loadFailDesc : ui.unlockedDesc}
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onUseAiNow}
                className="w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#FEF3C7] via-[#FDE68A] to-[#FDE047] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_24px_rgba(251,191,36,0.38)] btn-pastel-spring"
              >
                <Sparkles className="w-5 h-5 text-[#B45309] shrink-0" />
                <span>{ui.useAiNowBtn}</span>
              </button>

              {!allVideosFailed && (
                <button
                  type="button"
                  onClick={onKeepRewardAndClose}
                  className="w-full min-h-[42px] px-4 py-2 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold cursor-pointer transition-colors"
                >
                  {ui.saveLaterBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`relative bg-black sm:border sm:border-white/15 overflow-hidden flex items-center justify-center shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${stageSizeClass}`}
        >
          {activeVideo ? (
            <video
              ref={videoRef}
              key={`reward-${activeVideo.id}-${currentIndex}`}
              src={activeVideo.videoUrl}
              autoPlay
              playsInline
              preload="auto"
              muted={muted}
              loop={false}
              onLoadedData={() => {
                if (videoRef.current?.paused && !videoRef.current.ended && !finishedRef.current) {
                  void attemptPlayback();
                }
              }}
              onCanPlay={() => {
                if (videoRef.current?.paused && !videoRef.current.ended && !finishedRef.current) {
                  void attemptPlayback();
                }
              }}
              onPlay={() => {
                if (!recordedImpressionRef.current && activeVideo) {
                  recordedImpressionRef.current = true;
                  onVideoShown?.(activeVideo);
                }
              }}
              onTimeUpdate={(e) => {
                const vid = e.currentTarget;
                if (Number.isFinite(vid.duration) && vid.duration > 0) {
                  setRemainingSeconds(Math.max(0, Math.ceil(vid.duration - vid.currentTime)));
                  setProgressPct(
                    Math.min(100, Math.max(0, (vid.currentTime / vid.duration) * 100))
                  );
                }
              }}
              onStalled={() => {
                const vid = videoRef.current;
                if (
                  vid &&
                  open &&
                  !finishedRef.current &&
                  !vid.ended &&
                  vid.readyState >= 2
                ) {
                  void attemptPlayback();
                }
              }}
              onPause={(e) => {
                const vid = e.currentTarget;
                if (open && !finishedRef.current && !vid.ended) {
                  void attemptPlayback();
                }
              }}
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                if (Number.isFinite(vid.duration) && vid.duration > 0) {
                  setRemainingSeconds(Math.max(1, Math.ceil(vid.duration)));
                }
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
              onEnded={markVideoCompleted}
              onError={handleVideoError}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div className="p-6 text-center text-white">
              <AlertCircle className="w-10 h-10 text-amber-300 mx-auto mb-2" />
              <button
                type="button"
                onClick={onUseAiNow}
                className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer"
              >
                {ui.useAiNowBtn}
              </button>
            </div>
          )}

          {/* Top bar: brand label + sound toggle + locked indicator (ZERO Skip button) */}
          <div className="absolute inset-x-0 top-0 z-30 p-2.5 sm:p-4 2xl:p-5 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex flex-wrap items-start justify-between gap-2 pointer-events-auto">
            <div className="min-w-0 max-w-full sm:max-w-[58%] space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] 2xl:text-xs font-bold text-white border border-white/15 max-w-full">
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="truncate">
                  {activeVideo?.brandName ? `${ui.adPrefix} ${activeVideo.brandName}` : ui.sponsorAd}
                </span>
              </span>
              <p className="text-[11px] 2xl:text-xs text-white/85 font-medium pl-0.5 truncate">
                {ui.watchingSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? ui.unmuteAria : ui.muteAria}
                className="min-h-[44px] px-3 sm:px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/25 text-xs 2xl:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-md"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className={needsSoundTap ? 'inline' : 'hidden sm:inline'}>
                  {needsSoundTap || muted ? ui.unmuteLabel : ui.soundOnLabel}
                </span>
              </button>

              <div
                aria-live="off"
                className="min-h-[44px] px-3.5 sm:px-4 py-1.5 rounded-full bg-slate-900/90 border border-white/25 text-white/95 font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 tabular-nums backdrop-blur-md whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {remainingSeconds !== null
                    ? ui.remainingSec(remainingSeconds)
                    : ui.lockedNoSkip}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom progress bar & hint */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 sm:px-4 py-3 sm:py-4 bg-gradient-to-t from-black/90 via-black/45 to-transparent space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] 2xl:text-xs text-white/85">
              <span className="truncate">{ui.bottomHint}</span>
              <span className="font-mono text-[10px] 2xl:text-xs text-amber-200 whitespace-nowrap tabular-nums">
                {remainingSeconds !== null ? ui.remainingSec(remainingSeconds) : ui.playingAd}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] via-[#A7F3D0] to-[#FDE68A] transition-[width] duration-300"
                style={{ width: `${Math.round(progressPct)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
