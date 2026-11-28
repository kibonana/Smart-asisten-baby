import React, { useEffect, useState } from 'react';
import babyBackdropImg from '../assets/images/baby_products_backdrop_1795885897672.jpg';
import {
  formatLocalDateKey,
  getActiveIndonesianHolidayTheme,
  type ActiveHolidayTheme,
} from '../utils/indonesianHolidays';

/**
 * Global animated background rendered behind all screens.
 * - Automatically detects Indonesian National Holidays & Celebrations based on calendar date
 *   and transforms the background theme for 3 consecutive days, then automatically reverts
 *   back to the default animated baby-products theme.
 * - Uses GPU-composited CSS transforms & opacity for smooth 60fps across mobile, tablet, desktop, and TV.
 */
export const AnimatedBabyBackground: React.FC = () => {
  const [imgFailed, setImgFailed] = useState(false);
  const [dateKey, setDateKey] = useState(() => formatLocalDateKey(new Date()));

  useEffect(() => {
    const syncDate = () => {
      const nextKey = formatLocalDateKey(new Date());
      setDateKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const interval = setInterval(syncDate, 60_000);
    return () => clearInterval(interval);
  }, []);

  const activeHoliday: ActiveHolidayTheme | null = React.useMemo(() => {
    const [y, m, d] = dateKey.split('-').map(Number);
    return getActiveIndonesianHolidayTheme(new Date(y, m - 1, d));
  }, [dateKey]);

  if (activeHoliday) {
    return (
      <HolidayAnimatedLayer
        holiday={activeHoliday}
        imgFailed={imgFailed}
        onImgError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-gradient-to-br from-[#E7F3FF] via-[#FFFDF7] to-[#FFEFE7]"
      aria-hidden="true"
    >
      {/* Soft radial ambient nursery glows */}
      <div
        className="absolute -top-24 -left-24 w-[420px] h-[420px] sm:w-[620px] sm:h-[620px] rounded-full opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(147, 197, 253, 0.42) 0%, rgba(147, 197, 253, 0) 70%)',
        }}
      />
      <div
        className="absolute -bottom-28 -right-20 w-[440px] h-[440px] sm:w-[660px] sm:h-[660px] rounded-full opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(253, 213, 177, 0.44) 0%, rgba(253, 213, 177, 0) 70%)',
        }}
      />

      {/* Watercolor baby-products backdrop artwork with gentle breathing motion */}
      {!imgFailed && (
        <img
          src={babyBackdropImg}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80 animate-baby-backdrop"
        />
      )}

      {/* Light breathable center veil for crisp WCAG AA legibility over cards and headings */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.56) 0%, rgba(255, 253, 249, 0.28) 58%, rgba(240, 248, 255, 0.16) 100%)',
        }}
      />

      {/* Animated drifting fluffy nursery cloud — Top Left */}
      <svg
        viewBox="0 0 180 90"
        className="absolute top-[5%] left-[3%] sm:left-[7%] w-28 sm:w-44 text-white/85 animate-baby-cloud drop-shadow-xs"
      >
        <path
          d="M42 70h96c15.5 0 28-11 28-24.5 0-12.3-10.3-22.4-23.8-24.2C137.4 9.2 124.2 1 108.5 1 93.1 1 80 9 74.6 20.6c-3.3-1.4-7-2.1-10.9-2.1-15.4 0-28 11.1-28 24.8 0 1.4.1 2.7.4 4C23.7 48.7 14 57.9 14 68.7 14 69.4 26.2 70 42 70z"
          fill="#FFFFFF"
          fillOpacity="0.82"
          stroke="#BAE6FD"
          strokeWidth="2.5"
        />
      </svg>

      {/* Animated drifting fluffy nursery cloud — Top Right */}
      <svg
        viewBox="0 0 160 80"
        className="hidden sm:block absolute top-[8%] right-[8%] w-36 lg:w-48 text-white/80 animate-baby-cloud"
        style={{ animationDelay: '-7s' }}
      >
        <path
          d="M36 64h88c13.8 0 25-9.8 25-21.8 0-11-9.2-20-21.2-21.6C123.5 9.8 111.7 2.5 97.6 2.5c-13.7 0-25.4 7.1-30.2 17.5-3-1.2-6.3-1.9-9.8-1.9-13.8 0-25 9.9-25 22.1 0 1.2.1 2.4.4 3.6-11 1.2-19.6 9.5-19.6 19.1 0 .7 10.6 1.1 22.6 1.1z"
          fill="#FFFDF9"
          fillOpacity="0.82"
          stroke="#FDE68A"
          strokeWidth="2"
        />
      </svg>

      {/* Animated Baby Milk Bottle (Botol Susu Bayi) — Left Margin */}
      <svg
        viewBox="0 0 96 128"
        className="absolute top-[19%] left-[2%] sm:left-[4%] lg:left-[6%] w-14 sm:w-20 lg:w-24 opacity-60 sm:opacity-70 animate-baby-float-a drop-shadow-xs"
      >
        <path
          d="M40 16c0-6 4-10 8-10s8 4 8 10v8H40v-8z"
          fill="#FCD34D"
          stroke="#92400E"
          strokeOpacity="0.35"
          strokeWidth="2.2"
        />
        <rect
          x="32"
          y="24"
          width="32"
          height="11"
          rx="5"
          fill="#93C5FD"
          stroke="#1D4ED8"
          strokeOpacity="0.35"
          strokeWidth="2.2"
        />
        <rect
          x="26"
          y="35"
          width="44"
          height="74"
          rx="14"
          fill="#FFFFFF"
          fillOpacity="0.9"
          stroke="#60A5FA"
          strokeOpacity="0.55"
          strokeWidth="2.5"
        />
        <path
          d="M28 60c7-4 14 4 20 0s13-4 20 0v36c0 6.6-5.4 12-12 12H40c-6.6 0-12-5.4-12-12V60z"
          fill="#FEF3C7"
        />
        <line x1="34" y1="54" x2="43" y2="54" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="34" y1="68" x2="41" y2="68" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="34" y1="82" x2="43" y2="82" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M54 78c0-3 2.3-5 4.6-5 1.5 0 2.7.8 3.4 2 .7-1.2 1.9-2 3.4-2 2.3 0 4.6 2 4.6 5 0 4-5.4 7.5-8 9.2-2.6-1.7-8-5.2-8-9.2z"
          fill="#FDA4AF"
          transform="translate(-10, -2)"
        />
      </svg>

      {/* Animated Baby Pacifier / Dot Bayi — Upper Right Margin */}
      <svg
        viewBox="0 0 100 100"
        className="absolute top-[16%] right-[2%] sm:right-[5%] lg:right-[7%] w-14 sm:w-20 lg:w-24 opacity-55 sm:opacity-70 animate-baby-sway drop-shadow-xs"
      >
        <circle cx="50" cy="28" r="13" fill="none" stroke="#60A5FA" strokeWidth="5.5" />
        <path
          d="M24 44c0-10 11.6-16 26-16s26 6 26 16c0 12-11 22-26 22S24 56 24 44z"
          fill="#FBCFE8"
          stroke="#EC4899"
          strokeOpacity="0.35"
          strokeWidth="2.5"
        />
        <circle cx="50" cy="44" r="9" fill="#FFFFFF" stroke="#F472B6" strokeWidth="2" />
        <path
          d="M42 64h16v12c0 6-3.6 11-8 11s-8-5-8-11V64z"
          fill="#FDE68A"
          stroke="#D97706"
          strokeOpacity="0.35"
          strokeWidth="2.2"
        />
      </svg>

      {/* Animated Baby Wooden & Pastel Rattle — Lower Left */}
      <svg
        viewBox="0 0 110 120"
        className="absolute bottom-[14%] left-[2%] sm:left-[4%] w-16 sm:w-22 lg:w-24 opacity-55 sm:opacity-70 animate-baby-float-b drop-shadow-xs"
        style={{ animationDelay: '-3s' }}
      >
        <circle
          cx="55"
          cy="40"
          r="26"
          fill="#E0F2FE"
          stroke="#38BDF8"
          strokeOpacity="0.6"
          strokeWidth="4"
        />
        <circle cx="55" cy="40" r="14" fill="#FFFDF9" stroke="#93C5FD" strokeWidth="2.5" />
        <circle cx="55" cy="40" r="7" fill="#FDE68A" />
        <circle cx="35" cy="20" r="8" fill="#BAE6FD" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2.5" />
        <circle cx="75" cy="20" r="8" fill="#BAE6FD" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2.5" />
        <rect
          x="48"
          y="65"
          width="14"
          height="36"
          rx="7"
          fill="#FDE68A"
          stroke="#D97706"
          strokeOpacity="0.35"
          strokeWidth="2.2"
        />
        <ellipse cx="55" cy="78" rx="14" ry="4.5" fill="#FBCFE8" stroke="#EC4899" strokeOpacity="0.3" strokeWidth="1.8" />
        <ellipse cx="55" cy="87" rx="14" ry="4.5" fill="#A7F3D0" stroke="#059669" strokeOpacity="0.3" strokeWidth="1.8" />
        <circle cx="55" cy="103" r="9" fill="#FCD34D" stroke="#D97706" strokeOpacity="0.35" strokeWidth="2" />
      </svg>

      {/* Animated Baby Skincare / Lotion Bottle — Mid/Lower Right */}
      <svg
        viewBox="0 0 96 124"
        className="absolute bottom-[18%] right-[2%] sm:right-[4%] lg:right-[6%] w-14 sm:w-20 lg:w-24 opacity-55 sm:opacity-70 animate-baby-float-c drop-shadow-xs"
        style={{ animationDelay: '-5s' }}
      >
        <path
          d="M36 18h28c2.2 0 4 1.8 4 4s-1.8 4-4 4H46v8h-6V26h-4c-2.2 0-4-1.8-4-4s1.8-4 4-4z"
          fill="#A7F3D0"
          stroke="#059669"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <rect x="40" y="34" width="16" height="8" rx="2" fill="#6EE7B7" />
        <rect
          x="24"
          y="42"
          width="48"
          height="68"
          rx="16"
          fill="#FFF1F2"
          stroke="#FDA4AF"
          strokeOpacity="0.65"
          strokeWidth="2.5"
        />
        <rect x="33" y="56" width="30" height="36" rx="8" fill="#FFFFFF" stroke="#FECDD3" strokeWidth="2" />
        <path
          d="M48 64c6 2 9 7 8 14-7-1-11-5-8-14z"
          fill="#6EE7B7"
          stroke="#059669"
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
        <line x1="48" y1="68" x2="48" y2="84" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" />
      </svg>

      {/* Animated Folded Baby Diaper */}
      <svg
        viewBox="0 0 112 90"
        className="hidden md:block absolute top-[50%] left-[2.5%] lg:left-[4%] w-20 lg:w-24 opacity-55 animate-baby-float-c drop-shadow-xs"
        style={{ animationDelay: '-2s' }}
      >
        <path
          d="M18 24h76c4 0 7 3 7 7v14c0 18-13 33-31 35H42C24 78 11 63 11 45V31c0-4 3-7 7-7z"
          fill="#FFFFFF"
          stroke="#60A5FA"
          strokeOpacity="0.55"
          strokeWidth="2.5"
        />
        <rect x="14" y="24" width="84" height="14" rx="5" fill="#DBEAFE" />
        <rect x="13" y="34" width="16" height="9" rx="4" fill="#93C5FD" />
        <rect x="83" y="34" width="16" height="9" rx="4" fill="#93C5FD" />
        <circle cx="56" cy="57" r="6" fill="#FDE68A" />
        <circle cx="44" cy="59" r="4" fill="#BFDBFE" />
        <circle cx="68" cy="59" r="4" fill="#FBCFE8" />
      </svg>

      {/* Animated Baby Bib */}
      <svg
        viewBox="0 0 100 110"
        className="hidden md:block absolute top-[46%] right-[2.5%] lg:right-[4%] w-18 lg:w-22 opacity-55 animate-baby-sway drop-shadow-xs"
        style={{ animationDelay: '-4.5s' }}
      >
        <path
          d="M36 16c-6 0-12 6-12 16 0 4 2 8 4 11-8 8-12 19-12 31 0 15 15 26 34 26s34-11 34-26c0-12-4-23-12-31 2-3 4-7 4-11 0-10-6-16-12-16-4 0-6 3-7 8-2 8-5 12-11 12s-9-4-11-12c-1-5-3-8-7-8z"
          fill="#FEF9C3"
          stroke="#F59E0B"
          strokeOpacity="0.45"
          strokeWidth="2.5"
        />
        <circle cx="36" cy="62" r="3.5" fill="#93C5FD" />
        <circle cx="64" cy="62" r="3.5" fill="#FDA4AF" />
        <circle cx="50" cy="76" r="3.5" fill="#6EE7B7" />
        <circle cx="38" cy="82" r="3" fill="#FDBA74" />
        <circle cx="62" cy="82" r="3" fill="#93C5FD" />
      </svg>

      {/* Twinkling Golden Nursery Stars */}
      <StarSvg className="absolute top-[11%] left-[24%] w-5 sm:w-7 animate-baby-twinkle" fill="#FCD34D" stroke="#F59E0B" />
      <StarSvg className="absolute top-[13%] right-[25%] w-4 sm:w-6 animate-baby-twinkle" fill="#FDE68A" stroke="#F59E0B" delay="-2.3s" />
      <StarSvg className="hidden sm:block absolute bottom-[8%] left-[22%] w-5 animate-baby-twinkle" fill="#FBCFE8" stroke="#EC4899" delay="-3.8s" />
      <StarSvg className="hidden sm:block absolute bottom-[10%] right-[22%] w-5 animate-baby-twinkle" fill="#BAE6FD" stroke="#0284C7" delay="-1.2s" />
    </div>
  );
};

const StarSvg: React.FC<{
  className: string;
  fill: string;
  stroke: string;
  delay?: string;
}> = ({ className, fill, stroke, delay }) => (
  <svg viewBox="0 0 36 36" className={className} style={delay ? { animationDelay: delay } : undefined}>
    <path
      d="M18 3l4.2 9.4L32 13.8l-7.2 7 1.7 9.9L18 26l-8.5 4.7 1.7-9.9-7.2-7 9.8-1.4z"
      fill={fill}
      stroke={stroke}
      strokeOpacity="0.4"
      strokeWidth="1.5"
    />
  </svg>
);

const HOLIDAY_PALETTES: Record<
  ActiveHolidayTheme['themeCategory'],
  {
    bgGradient: string;
    glowTopLeft: string;
    glowBottomRight: string;
    veil: string;
    starFill: string;
    starStroke: string;
  }
> = {
  kemerdekaan: {
    bgGradient: 'from-[#FFE8E8] via-[#FFFDF9] to-[#FDE8E8]',
    glowTopLeft: 'radial-gradient(circle, rgba(220, 38, 38, 0.24) 0%, rgba(220, 38, 38, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.24) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 249, 249, 0.48) 62%, rgba(254, 226, 226, 0.34) 100%)',
    starFill: '#FBBF24',
    starStroke: '#B45309',
  },
  natal: {
    bgGradient: 'from-[#EAF5FF] via-[#FFFDF8] to-[#ECFDF5]',
    glowTopLeft: 'radial-gradient(circle, rgba(22, 163, 74, 0.22) 0%, rgba(22, 163, 74, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(220, 38, 38, 0.20) 0%, rgba(220, 38, 38, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.74) 0%, rgba(248, 253, 250, 0.5) 60%, rgba(224, 242, 254, 0.32) 100%)',
    starFill: '#FDE047',
    starStroke: '#CA8A04',
  },
  buruh: {
    bgGradient: 'from-[#FFF4E0] via-[#FFFDF8] to-[#E6F1FF]',
    glowTopLeft: 'radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, rgba(245, 158, 11, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(29, 99, 220, 0.22) 0%, rgba(29, 99, 220, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 251, 242, 0.48) 60%, rgba(235, 243, 254, 0.3) 100%)',
    starFill: '#F59E0B',
    starStroke: '#B45309',
  },
  islami: {
    bgGradient: 'from-[#E6FAF2] via-[#FFFDF7] to-[#FEF7E0]',
    glowTopLeft: 'radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, rgba(16, 185, 129, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.26) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.74) 0%, rgba(247, 254, 250, 0.48) 60%, rgba(254, 249, 231, 0.3) 100%)',
    starFill: '#FCD34D',
    starStroke: '#D97706',
  },
  imlek: {
    bgGradient: 'from-[#FFE5E5] via-[#FFF9F2] to-[#FFF1D6]',
    glowTopLeft: 'radial-gradient(circle, rgba(220, 38, 38, 0.26) 0%, rgba(220, 38, 38, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.30) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 248, 244, 0.5) 60%, rgba(254, 226, 226, 0.32) 100%)',
    starFill: '#FBBF24',
    starStroke: '#B91C1C',
  },
  nyepi_waisak: {
    bgGradient: 'from-[#FFF4E2] via-[#FFFDF9] to-[#F3EAFF]',
    glowTopLeft: 'radial-gradient(circle, rgba(245, 158, 11, 0.25) 0%, rgba(245, 158, 11, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(168, 85, 247, 0.20) 0%, rgba(168, 85, 247, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.74) 0%, rgba(255, 252, 245, 0.5) 60%, rgba(243, 232, 255, 0.28) 100%)',
    starFill: '#FDE68A',
    starStroke: '#D97706',
  },
  kristiani_paskah: {
    bgGradient: 'from-[#EAF4FF] via-[#FFFDF9] to-[#FEF8E8]',
    glowTopLeft: 'radial-gradient(circle, rgba(56, 189, 248, 0.26) 0%, rgba(56, 189, 248, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, rgba(251, 191, 36, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.74) 0%, rgba(248, 251, 255, 0.5) 60%, rgba(254, 249, 235, 0.28) 100%)',
    starFill: '#FDE047',
    starStroke: '#D97706',
  },
  nasional: {
    bgGradient: 'from-[#FFF2E2] via-[#FFFDF8] to-[#E9F3FF]',
    glowTopLeft: 'radial-gradient(circle, rgba(217, 119, 6, 0.24) 0%, rgba(217, 119, 6, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(29, 99, 220, 0.22) 0%, rgba(29, 99, 220, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 252, 247, 0.48) 60%, rgba(235, 243, 254, 0.3) 100%)',
    starFill: '#FBBF24',
    starStroke: '#B45309',
  },
};

const HolidayAnimatedLayer: React.FC<{
  holiday: ActiveHolidayTheme;
  imgFailed: boolean;
  onImgError: () => void;
}> = ({ holiday, imgFailed, onImgError }) => {
  const palette = HOLIDAY_PALETTES[holiday.themeCategory];

  return (
    <div
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-gradient-to-br ${palette.bgGradient}`}
      aria-hidden="true"
      data-holiday-theme={holiday.id}
    >
      <div
        className="absolute -top-24 -left-24 w-[420px] h-[420px] sm:w-[620px] sm:h-[620px] rounded-full opacity-80"
        style={{ background: palette.glowTopLeft }}
      />
      <div
        className="absolute -bottom-28 -right-20 w-[440px] h-[440px] sm:w-[660px] sm:h-[660px] rounded-full opacity-80"
        style={{ background: palette.glowBottomRight }}
      />

      {/* Subtle continuity with baby-store backdrop */}
      {!imgFailed && (
        <img
          src={babyBackdropImg}
          alt=""
          referrerPolicy="no-referrer"
          onError={onImgError}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-28 animate-baby-backdrop"
        />
      )}

      {/* Legibility veil */}
      <div className="absolute inset-0" style={{ background: palette.veil }} />

      {/* Holiday-specific animated motifs */}
      {holiday.themeCategory === 'kemerdekaan' && (
        <>
          {/* Waving Merah Putih Flag — Top Left */}
          <svg
            viewBox="0 0 150 110"
            className="absolute top-[6%] left-[2%] sm:left-[5%] w-24 sm:w-36 lg:w-44 opacity-80 animate-holiday-flag drop-shadow-xs"
          >
            <rect x="12" y="10" width="5" height="92" rx="2.5" fill="#92400E" />
            <circle cx="14.5" cy="9" r="5" fill="#FBBF24" />
            <path d="M17 16c28-8 56 8 84 0v26c-28 8-56-8-84 0V16z" fill="#DC2626" />
            <path d="M17 42c28-8 56 8 84 0v26c-28 8-56-8-84 0V42z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          </svg>

          {/* Waving Merah Putih Flag — Top Right */}
          <svg
            viewBox="0 0 150 110"
            className="hidden sm:block absolute top-[7%] right-[5%] w-32 lg:w-40 opacity-75 animate-holiday-flag drop-shadow-xs"
            style={{ animationDelay: '-2.5s' }}
          >
            <rect x="12" y="10" width="5" height="92" rx="2.5" fill="#92400E" />
            <circle cx="14.5" cy="9" r="5" fill="#FBBF24" />
            <path d="M17 16c28-8 56 8 84 0v26c-28 8-56-8-84 0V16z" fill="#DC2626" />
            <path d="M17 42c28-8 56 8 84 0v26c-28 8-56-8-84 0V42z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          </svg>

          {/* Festive Red & White Pennant Bunting — Lower Left */}
          <svg
            viewBox="0 0 180 70"
            className="absolute bottom-[12%] left-[2%] sm:left-[4%] w-28 sm:w-40 opacity-70 animate-baby-float-b"
          >
            <path d="M8 12 Q90 34 172 12" fill="none" stroke="#B91C1C" strokeWidth="2.5" />
            <polygon points="22,15 44,19 31,48" fill="#DC2626" />
            <polygon points="52,20 74,22 62,50" fill="#FFFFFF" stroke="#FCA5A5" strokeWidth="1.5" />
            <polygon points="82,22 104,22 93,50" fill="#DC2626" />
            <polygon points="112,20 134,18 124,48" fill="#FFFFFF" stroke="#FCA5A5" strokeWidth="1.5" />
            <polygon points="142,16 164,13 155,44" fill="#DC2626" />
          </svg>

          {/* Red-White Hot Air Celebration Balloon — Lower Right */}
          <svg
            viewBox="0 0 96 128"
            className="absolute bottom-[16%] right-[3%] sm:right-[6%] w-16 sm:w-22 lg:w-24 opacity-75 animate-baby-float-a"
          >
            <circle cx="48" cy="44" r="32" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
            <path d="M16 44a32 32 0 0 1 64 0H16z" fill="#DC2626" />
            <line x1="36" y1="74" x2="40" y2="92" stroke="#92400E" strokeWidth="2" />
            <line x1="60" y1="74" x2="56" y2="92" stroke="#92400E" strokeWidth="2" />
            <rect x="38" y="92" width="20" height="14" rx="4" fill="#FDE68A" stroke="#B45309" strokeWidth="2" />
          </svg>
        </>
      )}

      {holiday.themeCategory === 'natal' && (
        <>
          {/* Soft Pine / Christmas Tree — Left */}
          <svg
            viewBox="0 0 110 140"
            className="absolute bottom-[12%] left-[2%] sm:left-[5%] w-20 sm:w-28 opacity-75 animate-baby-float-b"
          >
            <rect x="47" y="106" width="16" height="22" rx="3" fill="#92400E" />
            <polygon points="55,14 22,58 88,58" fill="#15803D" />
            <polygon points="55,38 16,84 94,84" fill="#16A34A" />
            <polygon points="55,62 12,110 98,110" fill="#22C55E" />
            <circle cx="45" cy="52" r="4.5" fill="#DC2626" />
            <circle cx="66" cy="74" r="4.5" fill="#FBBF24" />
            <circle cx="38" cy="94" r="4.5" fill="#EF4444" />
            <circle cx="72" cy="98" r="4.5" fill="#FDE047" />
            <path d="M55 4l3.5 7 7.5 1.1-5.5 5.3 1.3 7.6L55 21.4 48.2 25l1.3-7.6L44 12.1l7.5-1.1z" fill="#FACC15" />
          </svg>

          {/* Hanging Golden & Crimson Ornament — Top Right */}
          <svg
            viewBox="0 0 90 120"
            className="absolute top-[10%] right-[4%] sm:right-[7%] w-16 sm:w-22 opacity-80 animate-baby-sway"
          >
            <line x1="45" y1="0" x2="45" y2="34" stroke="#B45309" strokeWidth="2.5" />
            <rect x="37" y="32" width="16" height="10" rx="3" fill="#FBBF24" />
            <circle cx="45" cy="68" r="28" fill="#DC2626" stroke="#FCA5A5" strokeWidth="2.5" />
            <path d="M21 68c16-10 32 10 48 0" fill="none" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="35" cy="56" r="4" fill="#FEF08A" />
            <circle cx="54" cy="78" r="3.5" fill="#FEF08A" />
          </svg>

          {/* Animated Falling Snowflakes */}
          {[
            { left: '12%', delay: '0s', size: 'w-5' },
            { left: '28%', delay: '-4s', size: 'w-4' },
            { left: '74%', delay: '-7s', size: 'w-5' },
            { left: '88%', delay: '-11s', size: 'w-6' },
          ].map((flake, i) => (
            <svg
              key={i}
              viewBox="0 0 32 32"
              className={`absolute top-[4%] ${flake.size} opacity-70 animate-holiday-snow`}
              style={{ left: flake.left, animationDelay: flake.delay }}
            >
              <g stroke="#38BDF8" strokeWidth="2" strokeLinecap="round">
                <line x1="16" y1="4" x2="16" y2="28" />
                <line x1="4" y1="16" x2="28" y2="16" />
                <line x1="7.5" y1="7.5" x2="24.5" y2="24.5" />
                <line x1="24.5" y1="7.5" x2="7.5" y2="24.5" />
              </g>
            </svg>
          ))}
        </>
      )}

      {holiday.themeCategory === 'buruh' && (
        <>
          {/* Rotating Golden Gear — Left */}
          <svg
            viewBox="0 0 100 100"
            className="absolute top-[16%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-60 animate-holiday-gear"
          >
            <circle cx="50" cy="50" r="24" fill="#FDE68A" stroke="#D97706" strokeWidth="8" strokeDasharray="10 8" />
            <circle cx="50" cy="50" r="11" fill="#FFFDF8" stroke="#D97706" strokeWidth="3" />
          </svg>

          {/* Rotating Blue/Sky Gear — Bottom Right */}
          <svg
            viewBox="0 0 100 100"
            className="absolute bottom-[14%] right-[3%] sm:right-[6%] w-20 sm:w-26 opacity-55 animate-holiday-gear"
            style={{ animationDirection: 'reverse' }}
          >
            <circle cx="50" cy="50" r="26" fill="#DBEAFE" stroke="#1D63DC" strokeWidth="8" strokeDasharray="11 8" />
            <circle cx="50" cy="50" r="12" fill="#FFFDF8" stroke="#1D63DC" strokeWidth="3" />
          </svg>

          {/* Uplifting Laurel & Ribbon — Top Right */}
          <svg
            viewBox="0 0 120 100"
            className="absolute top-[12%] right-[4%] sm:right-[8%] w-20 sm:w-28 opacity-70 animate-baby-float-a"
          >
            <path d="M22 65c8-26 24-38 38-38s30 12 38 38" fill="none" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
            <circle cx="60" cy="27" r="10" fill="#FBBF24" />
            <path d="M36 68l24-12 24 12-6 18-18-8-18 8z" fill="#1D63DC" fillOpacity="0.85" />
          </svg>
        </>
      )}

      {holiday.themeCategory === 'islami' && (
        <>
          {/* Glowing Swinging Fanous Lantern — Left */}
          <svg
            viewBox="0 0 90 130"
            className="absolute top-[12%] left-[3%] sm:left-[6%] w-14 sm:w-20 lg:w-24 opacity-80 animate-baby-sway"
          >
            <line x1="45" y1="0" x2="45" y2="24" stroke="#B45309" strokeWidth="2.5" />
            <path d="M32 24h26l6 14H26z" fill="#F59E0B" />
            <polygon points="24,38 66,38 58,92 32,92" fill="#FEF3C7" stroke="#059669" strokeWidth="3" />
            <circle cx="45" cy="65" r="10" fill="#FBBF24" fillOpacity="0.8" />
            <path d="M28 92h34l-6 14H34z" fill="#059669" />
          </svg>

          {/* Crescent Moon & Ketupat Woven Diamond — Right */}
          <svg
            viewBox="0 0 100 100"
            className="absolute top-[14%] right-[3%] sm:right-[7%] w-16 sm:w-22 opacity-75 animate-baby-float-a"
          >
            <path
              d="M62 18c-16 3-28 17-28 34s12 31 28 34c-20 4-40-11-40-34s20-38 40-34z"
              fill="#FBBF24"
              stroke="#B45309"
              strokeWidth="2"
            />
            <path d="M70 36l3 6.5 7 1-5 5 1.2 7L70 52l-6.2 3.5 1.2-7-5-5 7-1z" fill="#10B981" />
          </svg>

          {/* Ketupat Woven Motif — Lower Left */}
          <svg
            viewBox="0 0 96 120"
            className="absolute bottom-[14%] left-[3%] sm:left-[5%] w-16 sm:w-22 opacity-75 animate-baby-float-b"
          >
            <line x1="48" y1="6" x2="48" y2="24" stroke="#047857" strokeWidth="3" />
            <polygon points="48,22 78,56 48,90 18,56" fill="#A7F3D0" stroke="#059669" strokeWidth="3" />
            <line x1="33" y1="39" x2="63" y2="73" stroke="#059669" strokeWidth="2.2" />
            <line x1="63" y1="39" x2="33" y2="73" stroke="#059669" strokeWidth="2.2" />
            <path d="M40 90l-6 20M56 90l6 20" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </>
      )}

      {holiday.themeCategory === 'imlek' && (
        <>
          {/* Swaying Red Chinese Lantern — Left */}
          <svg
            viewBox="0 0 100 130"
            className="absolute top-[11%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-80 animate-baby-sway"
          >
            <line x1="50" y1="0" x2="50" y2="22" stroke="#B45309" strokeWidth="2.5" />
            <rect x="34" y="22" width="32" height="8" rx="3" fill="#FBBF24" />
            <ellipse cx="50" cy="58" rx="30" ry="28" fill="#DC2626" stroke="#FBBF24" strokeWidth="2.5" />
            <ellipse cx="50" cy="58" rx="14" ry="28" fill="none" stroke="#FCA5A5" strokeWidth="1.8" />
            <rect x="34" y="85" width="32" height="8" rx="3" fill="#FBBF24" />
            <line x1="42" y1="93" x2="40" y2="116" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
            <line x1="50" y1="93" x2="50" y2="120" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            <line x1="58" y1="93" x2="60" y2="116" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          </svg>

          {/* Swaying Red Chinese Lantern — Right */}
          <svg
            viewBox="0 0 100 130"
            className="hidden sm:block absolute top-[12%] right-[6%] w-22 opacity-75 animate-baby-sway"
            style={{ animationDelay: '-3.5s' }}
          >
            <line x1="50" y1="0" x2="50" y2="22" stroke="#B45309" strokeWidth="2.5" />
            <rect x="34" y="22" width="32" height="8" rx="3" fill="#FBBF24" />
            <ellipse cx="50" cy="58" rx="30" ry="28" fill="#EF4444" stroke="#FBBF24" strokeWidth="2.5" />
            <rect x="34" y="85" width="32" height="8" rx="3" fill="#FBBF24" />
            <line x1="50" y1="93" x2="50" y2="118" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </>
      )}

      {(holiday.themeCategory === 'nyepi_waisak' ||
        holiday.themeCategory === 'kristiani_paskah' ||
        holiday.themeCategory === 'nasional') && (
        <>
          {/* Blooming Lotus / Nusantara Batik Medallion — Left */}
          <svg
            viewBox="0 0 110 110"
            className="absolute top-[16%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-70 animate-baby-float-a"
          >
            <circle cx="55" cy="55" r="34" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
            <ellipse cx="55" cy="33" rx="10" ry="18" fill="#FBBF24" fillOpacity="0.65" />
            <ellipse cx="55" cy="77" rx="10" ry="18" fill="#FBBF24" fillOpacity="0.65" />
            <ellipse cx="33" cy="55" rx="18" ry="10" fill="#60A5FA" fillOpacity="0.55" />
            <ellipse cx="77" cy="55" rx="18" ry="10" fill="#60A5FA" fillOpacity="0.55" />
            <circle cx="55" cy="55" r="10" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />
          </svg>

          {/* Celebration Dove / Nusantara Ribbon — Right */}
          <svg
            viewBox="0 0 110 110"
            className="absolute bottom-[16%] right-[3%] sm:right-[6%] w-18 sm:w-24 opacity-70 animate-baby-float-b"
          >
            <circle cx="55" cy="55" r="34" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
            <path
              d="M30 62c10-16 26-24 44-16-8 10-12 18-10 28-14-4-24-8-34-12z"
              fill="#FFFFFF"
              stroke="#0284C7"
              strokeWidth="2"
            />
            <circle cx="68" cy="48" r="2.5" fill="#0284C7" />
          </svg>
        </>
      )}

      {/* Twinkling Celebration Stars across all Holiday Themes */}
      <StarSvg
        className="absolute top-[11%] left-[24%] w-5 sm:w-7 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
      />
      <StarSvg
        className="absolute top-[13%] right-[25%] w-4 sm:w-6 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
        delay="-2.3s"
      />
      <StarSvg
        className="hidden sm:block absolute bottom-[9%] left-[22%] w-5 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
        delay="-3.6s"
      />
      <StarSvg
        className="hidden sm:block absolute bottom-[11%] right-[22%] w-5 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
        delay="-1.4s"
      />
    </div>
  );
};
