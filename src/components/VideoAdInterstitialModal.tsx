import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, FastForward, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AdVideoRecord } from '../types';

const VIDEO_AD_LABELS = {
  id: {
    dialogAria: 'Tayangan Iklan Video',
    loadFail: 'Video iklan tidak dapat dimuat di perangkat ini.',
    continueShopping: 'Lanjut ke Halaman Belanja →',
    adPrefix: 'Iklan ·',
    sponsorAd: 'Iklan Sponsor',
    unmuteAria: 'Aktifkan suara iklan',
    muteAria: 'Bisukan suara iklan',
    unmuteLabel: 'Aktifkan Suara',
    soundOnLabel: 'Suara Aktif',
    skipCountdown: (s: number) => `Skip ${s} dtk`,
    playlistCount: (curr: number, total: number) => `Video ${curr} dari ${total}`,
    storeAdBar: 'Tayangan Iklan Toko',
    tapSkipHint: 'Klik "Skip Iklan" untuk lanjut',
    waitHint: (s: number) => `Mohon tunggu ${s} dtk`,
  },
  zh: {
    dialogAria: '视频广告播放',
    loadFail: '当前设备无法加载此广告视频。',
    continueShopping: '继续前往购物页面 →',
    adPrefix: '广告 ·',
    sponsorAd: '赞助广告',
    unmuteAria: '开启广告声音',
    muteAria: '静音广告',
    unmuteLabel: '开启声音',
    soundOnLabel: '声音已开启',
    skipCountdown: (s: number) => `${s}秒后跳过`,
    playlistCount: (curr: number, total: number) => `第 ${curr}/${total} 个视频`,
    storeAdBar: '门店推广视频',
    tapSkipHint: '点击“跳过广告”继续购物',
    waitHint: (s: number) => `请稍候 ${s} 秒`,
  },
  en: {
    dialogAria: 'Video Advertisement',
    loadFail: 'Unable to load this video ad on this device.',
    continueShopping: 'Continue to Shopping →',
    adPrefix: 'Ad ·',
    sponsorAd: 'Sponsored Ad',
    unmuteAria: 'Unmute ad audio',
    muteAria: 'Mute ad audio',
    unmuteLabel: 'Unmute',
    soundOnLabel: 'Sound On',
    skipCountdown: (s: number) => `Skip in ${s}s`,
    playlistCount: (curr: number, total: number) => `Video ${curr} of ${total}`,
    storeAdBar: 'Store Video Ad',
    tapSkipHint: 'Tap "Skip Ad" to continue',
    waitHint: (s: number) => `Please wait ${s}s`,
  },
  de: {
    dialogAria: 'Video-Werbung',
    loadFail: 'Dieses Werbevideo konnte auf diesem Gerät nicht geladen werden.',
    continueShopping: 'Weiter zum Einkauf →',
    adPrefix: 'Anzeige ·',
    sponsorAd: 'Gesponserte Anzeige',
    unmuteAria: 'Ton aktivieren',
    muteAria: 'Ton stummschalten',
    unmuteLabel: 'Ton an',
    soundOnLabel: 'Ton aktiv',
    skipCountdown: (s: number) => `Überspringen in ${s}s`,
    playlistCount: (curr: number, total: number) => `Video ${curr} von ${total}`,
    storeAdBar: 'Geschäfts-Werbevideo',
    tapSkipHint: 'Tippen Sie auf „Werbung überspringen“',
    waitHint: (s: number) => `Bitte warten (${s}s)`,
  },
  vi: {
    dialogAria: 'Quảng cáo video',
    loadFail: 'Không thể tải video quảng cáo trên thiết bị này.',
    continueShopping: 'Tiếp tục mua sắm →',
    adPrefix: 'Quảng cáo ·',
    sponsorAd: 'Quảng cáo tài trợ',
    unmuteAria: 'Bật âm thanh quảng cáo',
    muteAria: 'Tắt tiếng quảng cáo',
    unmuteLabel: 'Bật tiếng',
    soundOnLabel: 'Đã bật tiếng',
    skipCountdown: (s: number) => `Bỏ qua sau ${s}s`,
    playlistCount: (curr: number, total: number) => `Video ${curr} / ${total}`,
    storeAdBar: 'Video quảng cáo cửa hàng',
    tapSkipHint: 'Nhấn "Bỏ qua quảng cáo" để tiếp tục',
    waitHint: (s: number) => `Vui lòng chờ ${s}s`,
  },
  tl: {
    dialogAria: 'Patalastas na Video',
    loadFail: 'Hindi ma-load ang video ad na ito sa device.',
    continueShopping: 'Magpatuloy sa Pamimili →',
    adPrefix: 'Ad ·',
    sponsorAd: 'Sponsored Ad',
    unmuteAria: 'I-on ang tunog ng ad',
    muteAria: 'I-mute ang tunog ng ad',
    unmuteLabel: 'I-on ang Tunog',
    soundOnLabel: 'May Tunog',
    skipCountdown: (s: number) => `Mag-skip sa ${s}s`,
    playlistCount: (curr: number, total: number) => `Video ${curr} ng ${total}`,
    storeAdBar: 'Video Ad ng Tindahan',
    tapSkipHint: 'I-tap ang "Laktawan ang Ad" para magpatuloy',
    waitHint: (s: number) => `Maghintay ng ${s}s`,
  },
  ko: {
    dialogAria: '동영상 광고',
    loadFail: '이 기기에서 광고 동영상을 불러올 수 없습니다.',
    continueShopping: '쇼핑 계속하기 →',
    adPrefix: '광고 ·',
    sponsorAd: '스폰서 광고',
    unmuteAria: '광고 소리 켜기',
    muteAria: '광고 음소거',
    unmuteLabel: '소리 켜기',
    soundOnLabel: '소리 켜짐',
    skipCountdown: (s: number) => `${s}초 후 건너뛰기`,
    playlistCount: (curr: number, total: number) => `동영상 ${curr} / ${total}`,
    storeAdBar: '매장 홍보 영상',
    tapSkipHint: '계속하려면 "광고 건너뛰기"를 누르세요',
    waitHint: (s: number) => `${s}초만 기다려 주세요`,
  },
  ja: {
    dialogAria: '動画広告',
    loadFail: 'この端末では広告動画を読み込めません。',
    continueShopping: 'お買い物へ進む →',
    adPrefix: '広告 ·',
    sponsorAd: 'スポンサー広告',
    unmuteAria: '広告の音声をオンにする',
    muteAria: '広告をミュートする',
    unmuteLabel: '音声をオン',
    soundOnLabel: '音声オン',
    skipCountdown: (s: number) => `あと${s}秒でスキップ`,
    playlistCount: (curr: number, total: number) => `動画 ${curr} / ${total}`,
    storeAdBar: '店舗プロモーション動画',
    tapSkipHint: '「広告をスキップ」をタップして続行',
    waitHint: (s: number) => `しばらくお待ちください（${s}秒）`,
  },
  ar: {
    dialogAria: 'إعلان فيديو',
    loadFail: 'تعذر تحميل فيديو الإعلان على هذا الجهاز.',
    continueShopping: 'متابعة التسوق ←',
    adPrefix: 'إعلان ·',
    sponsorAd: 'إعلان ممول',
    unmuteAria: 'تشغيل صوت الإعلان',
    muteAria: 'كتم صوت الإعلان',
    unmuteLabel: 'تشغيل الصوت',
    soundOnLabel: 'الصوت مفعّل',
    skipCountdown: (s: number) => `تخطي خلال ${s} ث`,
    playlistCount: (curr: number, total: number) => `فيديو ${curr} من ${total}`,
    storeAdBar: 'فيديو إعلان المتجر',
    tapSkipHint: 'اضغط "تخطي الإعلان" للمتابعة',
    waitHint: (s: number) => `يرجى الانتظار ${s} ث`,
  },
  pt: {
    dialogAria: 'Anúncio em Vídeo',
    loadFail: 'Não foi possível carregar o vídeo neste dispositivo.',
    continueShopping: 'Continuar para as Compras →',
    adPrefix: 'Anúncio ·',
    sponsorAd: 'Anúncio Patrocinado',
    unmuteAria: 'Ativar som do anúncio',
    muteAria: 'Silenciar som do anúncio',
    unmuteLabel: 'Ativar Som',
    soundOnLabel: 'Som Ativo',
    skipCountdown: (s: number) => `Saltar em ${s}s`,
    playlistCount: (curr: number, total: number) => `Vídeo ${curr} de ${total}`,
    storeAdBar: 'Anúncio da Loja',
    tapSkipHint: 'Toque em "Saltar Anúncio" para continuar',
    waitHint: (s: number) => `Aguarde ${s}s`,
  },
  ms: {
    dialogAria: 'Tayangan Iklan Video',
    loadFail: 'Iklan video tidak dapat dimuatkan pada peranti ini.',
    continueShopping: 'Terus ke Halaman Belanja →',
    adPrefix: 'Iklan ·',
    sponsorAd: 'Iklan Tajaan',
    unmuteAria: 'Aktifkan bunyi iklan',
    muteAria: 'Bisukan bunyi iklan',
    unmuteLabel: 'Aktifkan Bunyi',
    soundOnLabel: 'Bunyi Aktif',
    skipCountdown: (s: number) => `Langkau ${s} saat`,
    playlistCount: (curr: number, total: number) => `Video ${curr} daripada ${total}`,
    storeAdBar: 'Tayangan Iklan Kedai',
    tapSkipHint: 'Tekan "Langkau Iklan" untuk teruskan',
    waitHint: (s: number) => `Sila tunggu ${s} saat`,
  },
} as const;

interface VideoAdInterstitialModalProps {
  open: boolean;
  videos: AdVideoRecord[];
  skipDelaySeconds: 5 | 10;
  contextLabel?: string;
  onVideoShown?: (video: AdVideoRecord) => void;
  onComplete: () => void;
}

export const VideoAdInterstitialModal: React.FC<VideoAdInterstitialModalProps> = ({
  open,
  videos,
  skipDelaySeconds,
  contextLabel,
  onVideoShown,
  onComplete,
}) => {
  const { language, t } = useI18n();
  const ui = VIDEO_AD_LABELS[language] || VIDEO_AD_LABELS.id;
  const resolvedContextLabel = contextLabel || ui.sponsorAd;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const mutedRef = useRef(false);
  const failedKeysRef = useRef<Record<string, boolean>>({});
  const lastRecordedSlotRef = useRef<string>('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(skipDelaySeconds);
  const [muted, setMuted] = useState(false);
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const [videoLoadFailed, setVideoLoadFailed] = useState(false);
  const [videoOrientation, setVideoOrientation] = useState<'portrait' | 'landscape' | 'square'>(
    'portrait',
  );

  const handleSkipClick = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch {
        // Ignore media teardown errors
      }
    }
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!open) {
      completedRef.current = false;
      return;
    }
    completedRef.current = false;
    mutedRef.current = false;
    failedKeysRef.current = {};
    lastRecordedSlotRef.current = '';
    setCurrentIndex(0);
    setSecondsLeft(skipDelaySeconds);
    setMuted(false);
    setNeedsSoundTap(false);
    setVideoLoadFailed(false);
    setVideoOrientation('portrait');
  }, [open, skipDelaySeconds]);

  // Countdown runs ONLY to unlock the Skip button (never pauses, stops, resets, or closes the video).
  useEffect(() => {
    if (!open || videos.length === 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, videos.length, skipDelaySeconds]);

  const activeVideo =
    videos.length > 0 && currentIndex < videos.length ? videos[currentIndex] : null;
  const activeVideoId = activeVideo?.id ?? '';
  const activeVideoUrl = activeVideo?.videoUrl ?? '';

  const attemptPlayback = useCallback(async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !open || !activeVideoUrl || completedRef.current) return;

    videoEl.setAttribute('playsinline', 'true');
    videoEl.setAttribute('webkit-playsinline', 'true');
    videoEl.muted = mutedRef.current;

    try {
      if (videoEl.paused && !videoEl.ended) {
        await videoEl.play();
      }
    } catch {
      if (!videoRef.current || completedRef.current) return;
      mutedRef.current = true;
      videoEl.muted = true;
      setMuted(true);
      setNeedsSoundTap(true);
      try {
        if (!videoEl.ended) {
          await videoEl.play();
        }
      } catch {
        // Wait for user interaction if browser blocks playback completely
      }
    }
  }, [open, activeVideoUrl]);

  const handleVideoEnded = useCallback(() => {
    if (completedRef.current || videos.length === 0) return;

    // Advance across playable videos and wrap back to video #1 continuously until Skip is clicked
    for (let step = 1; step <= videos.length; step += 1) {
      const candidateIdx = (currentIndex + step) % videos.length;
      const candidate = videos[candidateIdx];
      if (!failedKeysRef.current[`${candidate.id}::${candidate.videoUrl}`]) {
        if (candidateIdx === currentIndex) {
          const vid = videoRef.current;
          if (vid) {
            try {
              vid.currentTime = 0;
            } catch {
              // Ignore seek errors on unseekable streams
            }
            void attemptPlayback();
          }
        } else {
          setCurrentIndex(candidateIdx);
        }
        return;
      }
    }

    const vid = videoRef.current;
    if (vid) {
      try {
        vid.currentTime = 0;
      } catch {
        // Ignore seek errors
      }
      void attemptPlayback();
    }
  }, [videos, currentIndex, attemptPlayback]);

  useEffect(() => {
    if (!open || !activeVideoId || !activeVideoUrl) return;
    setVideoLoadFailed(false);
    setVideoOrientation('portrait');
    void attemptPlayback();
  }, [open, activeVideoId, activeVideoUrl, attemptPlayback]);

  const canSkip = secondsLeft <= 0 || videoLoadFailed;

  // Guard: when Skip button unlocks (secondsLeft hits 0), keep video playing uninterrupted
  useEffect(() => {
    if (!open || !canSkip || completedRef.current || videoLoadFailed) return;
    const vid = videoRef.current;
    if (vid && vid.paused && !vid.ended) {
      void attemptPlayback();
    }
  }, [open, canSkip, videoLoadFailed, attemptPlayback]);

  // Playback watchdog: recover automatically if mobile browser pauses/stalls or stops on last frame
  useEffect(() => {
    if (!open || videoLoadFailed || videos.length === 0) return;
    let nearEndTicks = 0;

    const watchdog = window.setInterval(() => {
      const vid = videoRef.current;
      if (!vid || completedRef.current) return;

      if (vid.ended) {
        nearEndTicks = 0;
        handleVideoEnded();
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
          handleVideoEnded();
          return;
        }
      } else {
        nearEndTicks = 0;
      }

      if (vid.paused && vid.readyState >= 2) {
        void attemptPlayback();
      }
    }, 350);

    return () => window.clearInterval(watchdog);
  }, [open, videoLoadFailed, videos.length, attemptPlayback, handleVideoEnded]);

  if (!open || !activeVideo) return null;

  const playableVideoCount = videos.filter(
    (v) => !failedKeysRef.current[`${v.id}::${v.videoUrl}`]
  ).length;

  const toggleSound = () => {
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    setNeedsSoundTap(false);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (videoRef.current.paused && !videoRef.current.ended) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleVideoError = () => {
    const brokenKey = `${activeVideo.id}::${activeVideo.videoUrl}`;
    const nextFailed = { ...failedKeysRef.current, [brokenKey]: true };
    failedKeysRef.current = nextFailed;

    for (let step = 1; step <= videos.length; step += 1) {
      const candidateIdx = (currentIndex + step) % videos.length;
      const candidate = videos[candidateIdx];
      if (!nextFailed[`${candidate.id}::${candidate.videoUrl}`]) {
        setCurrentIndex(candidateIdx);
        return;
      }
    }

    // Never trap the user if every video URL fails to load
    setVideoLoadFailed(true);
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
      aria-label={ui.dialogAria}
    >
      {/* Adaptive stage frames portrait (9:16), square (1:1), and widescreen (16:9) video ads proportionally on every viewport */}
      <div
        className={`relative bg-black sm:border sm:border-white/15 overflow-hidden flex items-center justify-center shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${stageSizeClass}`}
      >
        {!videoLoadFailed ? (
          <video
            ref={videoRef}
            key={`${activeVideo.id}-${currentIndex}`}
            src={activeVideo.videoUrl}
            autoPlay
            playsInline
            preload="auto"
            muted={muted}
            loop={playableVideoCount <= 1}
            onLoadedData={() => {
              if (videoRef.current?.paused && !videoRef.current.ended) {
                void attemptPlayback();
              }
            }}
            onCanPlay={() => {
              if (videoRef.current?.paused && !videoRef.current.ended) {
                void attemptPlayback();
              }
            }}
            onPlay={() => {
              const slotTag = `${currentIndex}::${activeVideo.id}`;
              if (lastRecordedSlotRef.current !== slotTag) {
                lastRecordedSlotRef.current = slotTag;
                onVideoShown?.(activeVideo);
              }
            }}
            onStalled={() => {
              const vid = videoRef.current;
              if (vid && open && !completedRef.current && !videoLoadFailed && !vid.ended && vid.readyState >= 2) {
                void attemptPlayback();
              }
            }}
            onPause={(e) => {
              const vid = e.currentTarget;
              if (open && !completedRef.current && !videoLoadFailed && !vid.ended) {
                void attemptPlayback();
              }
            }}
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
            onEnded={handleVideoEnded}
            onError={handleVideoError}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <div className="p-6 text-center text-white space-y-3 max-w-sm">
            <AlertCircle className="w-10 h-10 text-amber-300 mx-auto" />
            <p className="text-sm font-semibold">{ui.loadFail}</p>
            <button
              type="button"
              onClick={handleSkipClick}
              className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-sm cursor-pointer btn-pastel-spring"
            >
              {ui.continueShopping}
            </button>
          </div>
        )}

        {/* Top overlay controls — explicit z-30 so Skip button is always prominent & clickable */}
        <div className="absolute inset-x-0 top-0 z-30 p-2.5 sm:p-4 2xl:p-5 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex flex-wrap items-start justify-between gap-2 pointer-events-auto">
          <div className="min-w-0 max-w-full sm:max-w-[55%] space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] 2xl:text-xs font-bold text-white border border-white/15 max-w-full">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">
                {activeVideo.brandName ? `${ui.adPrefix} ${activeVideo.brandName}` : ui.sponsorAd}
              </span>
            </span>
            <p className="text-[11px] 2xl:text-xs text-white/80 font-medium pl-0.5 truncate">
              {resolvedContextLabel}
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

            {canSkip ? (
              <button
                type="button"
                onClick={handleSkipClick}
                className="min-h-[44px] px-4 sm:px-5 py-1.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.04] border border-[#FCD34D] text-[#1E293B] font-display font-extrabold text-xs sm:text-sm 2xl:text-base inline-flex items-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(253,230,138,0.45)] btn-pastel-spring whitespace-nowrap"
              >
                <span>{t('ad.skipNow')}</span>
                <FastForward className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <div
                aria-live="off"
                className="min-h-[44px] px-3.5 sm:px-4 py-1.5 rounded-full bg-slate-900/85 border border-white/25 text-white/95 font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 tabular-nums backdrop-blur-md whitespace-nowrap"
              >
                <span>{ui.skipCountdown(secondsLeft)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom indicator */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 sm:px-4 py-2.5 sm:py-3.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex items-center justify-between gap-2 text-[11px] 2xl:text-xs text-white/85">
          <span className="truncate">
            {videos.length > 1
              ? ui.playlistCount((currentIndex % videos.length) + 1, videos.length)
              : ui.storeAdBar}
          </span>
          <span className="font-mono text-[10px] 2xl:text-xs text-white/70 whitespace-nowrap">
            {canSkip ? ui.tapSkipHint : ui.waitHint(secondsLeft)}
          </span>
        </div>
      </div>
    </div>
  );
};
