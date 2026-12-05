import React, { useEffect, useState } from 'react';
import babyBackdropImg from '../assets/images/baby_products_backdrop_1795885897672.jpg';
import {
  formatLocalDateKey,
  getActiveIndonesianHolidayTheme,
  type ActiveHolidayTheme,
} from '../utils/indonesianHolidays';

/**
 * Global animated Soft Baby Pastel background rendered behind all screens.
 * - Uses calming pastel gradients (#E0F2FE -> #F0FDF4 -> #FFFBEB) with gentle, transparent
 *   baby-themed SVG clouds, stars, soap bubbles, and minimalist pacifier/bottle motifs.
 * - Automatically detects Indonesian National Holidays & Celebrations for 3 consecutive days
 *   and switches softly back to the default Baby Pastel theme.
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
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FFFBEB]"
      aria-hidden="true"
    >
      {/* Ultra-soft pastel ambient washes (Baby Sky Blue, Mint Cream, Butter/Peach) */}
      <div
        className="absolute -top-28 -left-24 w-[420px] h-[420px] sm:w-[680px] sm:h-[680px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(186, 230, 253, 0.72) 0%, rgba(224, 242, 254, 0) 70%)',
        }}
      />
      <div
        className="absolute top-[16%] -right-24 w-[400px] h-[400px] sm:w-[640px] sm:h-[640px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(167, 243, 208, 0.55) 0%, rgba(240, 253, 244, 0) 70%)',
        }}
      />
      <div
        className="absolute -bottom-32 left-1/2 -translate-x-1/2 w-[560px] h-[420px] sm:w-[980px] sm:h-[520px] rounded-full opacity-80"
        style={{
          background:
            'radial-gradient(circle, rgba(254, 243, 199, 0.72) 0%, rgba(255, 251, 235, 0) 72%)',
        }}
      />

      {/* Fluffy Soft Translucent Clouds */}
      <PastelCloudSvg className="absolute top-[6%] left-[3%] sm:left-[7%] w-28 sm:w-44 opacity-60 animate-baby-cloud" />
      <PastelCloudSvg
        className="hidden sm:block absolute top-[11%] right-[6%] w-36 lg:w-52 opacity-50 animate-baby-cloud"
        delay="-6s"
      />
      <PastelCloudSvg
        className="hidden md:block absolute bottom-[10%] left-[4%] w-36 opacity-45 animate-baby-cloud"
        delay="-11s"
      />

      {/* Minimalist Transparent Baby Motifs (Bottle & Pacifier outlines) on outer margins */}
      <svg
        viewBox="0 0 96 128"
        className="hidden sm:block absolute top-[24%] left-[2.5%] lg:left-[4.5%] w-14 lg:w-18 opacity-25 animate-baby-float-a"
      >
        <g
          transform="rotate(-14 48 64)"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M40 18c0-6 4-10 8-10s8 4 8 10v8H40v-8z" />
          <rect x="31" y="26" width="34" height="10" rx="5" />
          <rect x="26" y="36" width="44" height="72" rx="14" />
          <line x1="34" y1="54" x2="44" y2="54" />
          <line x1="34" y1="68" x2="41" y2="68" />
          <line x1="34" y1="82" x2="44" y2="82" />
        </g>
      </svg>

      <svg
        viewBox="0 0 100 100"
        className="hidden sm:block absolute top-[28%] right-[3%] lg:right-[5%] w-14 lg:w-16 opacity-25 animate-baby-sway"
      >
        <g
          fill="none"
          stroke="#34D399"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="50" cy="28" r="13" />
          <path d="M24 45c0-10 11.6-16 26-16s26 6 26 16c0 12-11 22-26 22S24 57 24 45z" />
          <circle cx="50" cy="45" r="8" />
          <path d="M42 66h16v11c0 6-3.6 10-8 10s-8-4-8-10V66z" />
        </g>
      </svg>

      {/* Soft Floating Soap Bubbles */}
      <SoapBubbleSvg className="absolute top-[18%] left-[18%] w-7 sm:w-9 animate-baby-bubble" />
      <SoapBubbleSvg
        className="hidden sm:block absolute top-[22%] right-[19%] w-8 animate-baby-bubble"
        delay="-3.5s"
      />
      <SoapBubbleSvg
        className="absolute bottom-[18%] right-[10%] w-6 sm:w-8 animate-baby-bubble"
        delay="-6.2s"
      />
      <SoapBubbleSvg
        className="hidden md:block absolute bottom-[22%] left-[14%] w-7 animate-baby-bubble"
        delay="-2.1s"
      />

      {/* Minimalist Pastel Stars & Tiny Dots */}
      <StarSvg
        className="absolute top-[10%] left-[25%] w-4 sm:w-5 animate-baby-twinkle"
        fill="#FDE68A"
        stroke="#F59E0B"
      />
      <StarSvg
        className="absolute top-[15%] right-[24%] w-3.5 sm:w-4.5 animate-baby-twinkle"
        fill="#BAE6FD"
        stroke="#0284C7"
        delay="-2.3s"
      />
      <StarSvg
        className="absolute bottom-[15%] left-[18%] w-4 sm:w-6 animate-baby-twinkle"
        fill="#A7F3D0"
        stroke="#059669"
        delay="-3.4s"
      />
      <StarSvg
        className="absolute bottom-[16%] right-[16%] w-4.5 sm:w-6 animate-baby-twinkle"
        fill="#FDE68A"
        stroke="#F59E0B"
        delay="-1.2s"
      />
      <StarSvg
        className="hidden md:block absolute top-[54%] left-[5%] w-4.5 animate-baby-twinkle"
        fill="#FDBA74"
        stroke="#EA580C"
        delay="-2.8s"
      />
      <StarSvg
        className="hidden md:block absolute top-[58%] right-[6%] w-4.5 animate-baby-twinkle"
        fill="#A7F3D0"
        stroke="#059669"
        delay="-4.1s"
      />

      {/* Gentle Horizon Cloud Wave at bottom */}
      <svg
        viewBox="0 0 1440 180"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-24 sm:h-32 opacity-55"
      >
        <path
          d="M0 96 C 240 42, 480 120, 720 82 C 960 44, 1200 112, 1440 72 L 1440 180 L 0 180 Z"
          fill="#FFFFFF"
          fillOpacity="0.65"
        />
      </svg>
    </div>
  );
};

const PastelCloudSvg: React.FC<{ className?: string; delay?: string }> = ({
  className = '',
  delay,
}) => (
  <svg
    viewBox="0 0 180 86"
    fill="none"
    className={className}
    style={delay ? { animationDelay: delay } : undefined}
  >
    <path
      d="M36 72h108c16 0 28-11 28-25 0-13-10-24-23-25C143 9 128 2 110 2c-16 0-30 8-37 20-4-2-9-3-14-3-16 0-29 12-30 27-11 2-19 11-19 22 0 13 11 24 26 24z"
      fill="#FFFFFF"
      fillOpacity="0.72"
      stroke="#BAE6FD"
      strokeOpacity="0.55"
      strokeWidth="2"
    />
  </svg>
);

const SoapBubbleSvg: React.FC<{ className?: string; delay?: string }> = ({
  className = '',
  delay,
}) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    style={delay ? { animationDelay: delay } : undefined}
  >
    <circle
      cx="20"
      cy="20"
      r="16"
      fill="#FFFFFF"
      fillOpacity="0.28"
      stroke="#7DD3FC"
      strokeOpacity="0.55"
      strokeWidth="1.6"
    />
    <path
      d="M12 14c2-3 5-5 8-5"
      stroke="#FFFFFF"
      strokeOpacity="0.9"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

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
      fillOpacity="0.72"
      stroke={stroke}
      strokeOpacity="0.35"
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
    glowTopLeft: 'radial-gradient(circle, rgba(220, 38, 38, 0.18) 0%, rgba(220, 38, 38, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.18) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 249, 249, 0.54) 62%, rgba(254, 226, 226, 0.34) 100%)',
    starFill: '#FDE68A',
    starStroke: '#B45309',
  },
  natal: {
    bgGradient: 'from-[#EAF5FF] via-[#FFFDF8] to-[#ECFDF5]',
    glowTopLeft: 'radial-gradient(circle, rgba(22, 163, 74, 0.18) 0%, rgba(22, 163, 74, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(220, 38, 38, 0.16) 0%, rgba(220, 38, 38, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.8) 0%, rgba(248, 253, 250, 0.56) 60%, rgba(224, 242, 254, 0.34) 100%)',
    starFill: '#FEF08A',
    starStroke: '#CA8A04',
  },
  buruh: {
    bgGradient: 'from-[#FFF4E0] via-[#FFFDF8] to-[#E0F2FE]',
    glowTopLeft: 'radial-gradient(circle, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(56, 189, 248, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 251, 242, 0.52) 60%, rgba(224, 242, 254, 0.32) 100%)',
    starFill: '#FDE68A',
    starStroke: '#B45309',
  },
  islami: {
    bgGradient: 'from-[#E6FAF2] via-[#FFFDF7] to-[#FEF7E0]',
    glowTopLeft: 'radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(16, 185, 129, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(247, 254, 250, 0.54) 60%, rgba(254, 249, 231, 0.32) 100%)',
    starFill: '#FDE68A',
    starStroke: '#D97706',
  },
  imlek: {
    bgGradient: 'from-[#FFE5E5] via-[#FFF9F2] to-[#FFF1D6]',
    glowTopLeft: 'radial-gradient(circle, rgba(220, 38, 38, 0.2) 0%, rgba(220, 38, 38, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 248, 244, 0.54) 60%, rgba(254, 226, 226, 0.32) 100%)',
    starFill: '#FDE68A',
    starStroke: '#B91C1C',
  },
  nyepi_waisak: {
    bgGradient: 'from-[#FFF4E2] via-[#FFFDF9] to-[#F3EAFF]',
    glowTopLeft: 'radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(168, 85, 247, 0.16) 0%, rgba(168, 85, 247, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 252, 245, 0.54) 60%, rgba(243, 232, 255, 0.3) 100%)',
    starFill: '#FDE68A',
    starStroke: '#D97706',
  },
  kristiani_paskah: {
    bgGradient: 'from-[#EAF4FF] via-[#FFFDF9] to-[#FEF8E8]',
    glowTopLeft: 'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(56, 189, 248, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(251, 191, 36, 0.18) 0%, rgba(251, 191, 36, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(248, 251, 255, 0.54) 60%, rgba(254, 249, 235, 0.3) 100%)',
    starFill: '#FEF08A',
    starStroke: '#D97706',
  },
  nasional: {
    bgGradient: 'from-[#FFF2E2] via-[#FFFDF8] to-[#E0F2FE]',
    glowTopLeft: 'radial-gradient(circle, rgba(217, 119, 6, 0.18) 0%, rgba(217, 119, 6, 0) 70%)',
    glowBottomRight: 'radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(56, 189, 248, 0) 70%)',
    veil: 'radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 252, 247, 0.52) 60%, rgba(224, 242, 254, 0.3) 100%)',
    starFill: '#FDE68A',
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

      {!imgFailed && (
        <img
          src={babyBackdropImg}
          alt=""
          referrerPolicy="no-referrer"
          onError={onImgError}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-22 animate-baby-backdrop"
        />
      )}

      <div className="absolute inset-0" style={{ background: palette.veil }} />

      {holiday.themeCategory === 'kemerdekaan' && (
        <>
          <svg
            viewBox="0 0 150 110"
            className="absolute top-[6%] left-[2%] sm:left-[5%] w-24 sm:w-36 lg:w-44 opacity-70 animate-holiday-flag drop-shadow-xs"
          >
            <rect x="12" y="10" width="5" height="92" rx="2.5" fill="#92400E" />
            <circle cx="14.5" cy="9" r="5" fill="#FBBF24" />
            <path d="M17 16c28-8 56 8 84 0v26c-28 8-56-8-84 0V16z" fill="#DC2626" />
            <path d="M17 42c28-8 56 8 84 0v26c-28 8-56-8-84 0V42z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          </svg>
          <svg
            viewBox="0 0 150 110"
            className="hidden sm:block absolute top-[7%] right-[5%] w-32 lg:w-40 opacity-65 animate-holiday-flag drop-shadow-xs"
            style={{ animationDelay: '-2.5s' }}
          >
            <rect x="12" y="10" width="5" height="92" rx="2.5" fill="#92400E" />
            <circle cx="14.5" cy="9" r="5" fill="#FBBF24" />
            <path d="M17 16c28-8 56 8 84 0v26c-28 8-56-8-84 0V16z" fill="#DC2626" />
            <path d="M17 42c28-8 56 8 84 0v26c-28 8-56-8-84 0V42z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          </svg>
          <svg
            viewBox="0 0 180 70"
            className="absolute bottom-[12%] left-[2%] sm:left-[4%] w-28 sm:w-40 opacity-60 animate-baby-float-b"
          >
            <path d="M8 12 Q90 34 172 12" fill="none" stroke="#B91C1C" strokeWidth="2.5" />
            <polygon points="22,15 44,19 31,48" fill="#DC2626" />
            <polygon points="52,20 74,22 62,50" fill="#FFFFFF" stroke="#FCA5A5" strokeWidth="1.5" />
            <polygon points="82,22 104,22 93,50" fill="#DC2626" />
            <polygon points="112,20 134,18 124,48" fill="#FFFFFF" stroke="#FCA5A5" strokeWidth="1.5" />
            <polygon points="142,16 164,13 155,44" fill="#DC2626" />
          </svg>
        </>
      )}

      {holiday.themeCategory === 'natal' && (
        <>
          <svg
            viewBox="0 0 110 140"
            className="absolute bottom-[12%] left-[2%] sm:left-[5%] w-20 sm:w-28 opacity-65 animate-baby-float-b"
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
          {[
            { left: '12%', delay: '0s', size: 'w-5' },
            { left: '28%', delay: '-4s', size: 'w-4' },
            { left: '74%', delay: '-7s', size: 'w-5' },
            { left: '88%', delay: '-11s', size: 'w-6' },
          ].map((flake, i) => (
            <svg
              key={i}
              viewBox="0 0 32 32"
              className={`absolute top-[4%] ${flake.size} opacity-65 animate-holiday-snow`}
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
          <svg
            viewBox="0 0 100 100"
            className="absolute top-[16%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-50 animate-holiday-gear"
          >
            <circle cx="50" cy="50" r="24" fill="#FDE68A" stroke="#D97706" strokeWidth="8" strokeDasharray="10 8" />
            <circle cx="50" cy="50" r="11" fill="#FFFDF8" stroke="#D97706" strokeWidth="3" />
          </svg>
          <svg
            viewBox="0 0 100 100"
            className="absolute bottom-[14%] right-[3%] sm:right-[6%] w-20 sm:w-26 opacity-45 animate-holiday-gear"
            style={{ animationDirection: 'reverse' }}
          >
            <circle cx="50" cy="50" r="26" fill="#E0F2FE" stroke="#0284C7" strokeWidth="8" strokeDasharray="11 8" />
            <circle cx="50" cy="50" r="12" fill="#FFFDF8" stroke="#0284C7" strokeWidth="3" />
          </svg>
        </>
      )}

      {holiday.themeCategory === 'islami' && (
        <>
          <svg
            viewBox="0 0 90 130"
            className="absolute top-[12%] left-[3%] sm:left-[6%] w-14 sm:w-20 lg:w-24 opacity-70 animate-baby-sway"
          >
            <line x1="45" y1="0" x2="45" y2="24" stroke="#B45309" strokeWidth="2.5" />
            <path d="M32 24h26l6 14H26z" fill="#F59E0B" />
            <polygon points="24,38 66,38 58,92 32,92" fill="#FEF3C7" stroke="#059669" strokeWidth="3" />
            <circle cx="45" cy="65" r="10" fill="#FBBF24" fillOpacity="0.8" />
            <path d="M28 92h34l-6 14H34z" fill="#059669" />
          </svg>
          <svg
            viewBox="0 0 96 120"
            className="absolute bottom-[14%] left-[3%] sm:left-[5%] w-16 sm:w-22 opacity-65 animate-baby-float-b"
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
          <svg
            viewBox="0 0 100 130"
            className="absolute top-[11%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-70 animate-baby-sway"
          >
            <line x1="50" y1="0" x2="50" y2="22" stroke="#B45309" strokeWidth="2.5" />
            <rect x="34" y="22" width="32" height="8" rx="3" fill="#FBBF24" />
            <ellipse cx="50" cy="58" rx="30" ry="28" fill="#DC2626" stroke="#FBBF24" strokeWidth="2.5" />
            <ellipse cx="50" cy="58" rx="14" ry="28" fill="none" stroke="#FCA5A5" strokeWidth="1.8" />
            <rect x="34" y="85" width="32" height="8" rx="3" fill="#FBBF24" />
            <line x1="50" y1="93" x2="50" y2="120" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </>
      )}

      {(holiday.themeCategory === 'nyepi_waisak' ||
        holiday.themeCategory === 'kristiani_paskah' ||
        holiday.themeCategory === 'nasional') && (
        <>
          <svg
            viewBox="0 0 110 110"
            className="absolute top-[16%] left-[3%] sm:left-[6%] w-16 sm:w-24 opacity-60 animate-baby-float-a"
          >
            <circle cx="55" cy="55" r="34" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
            <ellipse cx="55" cy="33" rx="10" ry="18" fill="#FBBF24" fillOpacity="0.65" />
            <ellipse cx="55" cy="77" rx="10" ry="18" fill="#FBBF24" fillOpacity="0.65" />
            <ellipse cx="33" cy="55" rx="18" ry="10" fill="#7DD3FC" fillOpacity="0.6" />
            <ellipse cx="77" cy="55" rx="18" ry="10" fill="#7DD3FC" fillOpacity="0.6" />
            <circle cx="55" cy="55" r="10" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />
          </svg>
        </>
      )}

      <StarSvg
        className="absolute top-[11%] left-[24%] w-5 sm:w-6 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
      />
      <StarSvg
        className="absolute top-[13%] right-[25%] w-4 sm:w-5 animate-baby-twinkle"
        fill={palette.starFill}
        stroke={palette.starStroke}
        delay="-2.3s"
      />
    </div>
  );
};
