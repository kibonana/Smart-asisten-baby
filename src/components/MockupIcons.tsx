import React from 'react';
import {
  Award,
  Baby,
  Crown,
  Droplets,
  Gem,
  HeartHandshake,
  Milk,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Utensils,
} from 'lucide-react';
import type { CategorySlug, PriceTier } from '../types';

/** Soft pastel milk bottle + warm butter sunbeams for login & headers */
export const GlowingMilkBottleIcon: React.FC<{ className?: string }> = ({
  className = 'w-16 h-16',
}) => (
  <svg
    viewBox="0 0 110 88"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g transform="rotate(-16 38 46)">
      <path
        d="M30 14c0-5 3.5-8.5 7-8.5s7 3.5 7 8.5v5H30v-5z"
        fill="#BAE6FD"
        stroke="#0284C7"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <rect
        x="22"
        y="19"
        width="30"
        height="8"
        rx="4"
        fill="#A7F3D0"
        stroke="#059669"
        strokeWidth="2.6"
      />
      <rect
        x="18"
        y="27"
        width="38"
        height="48"
        rx="12"
        fill="#FFFFFF"
        stroke="#38BDF8"
        strokeWidth="3"
      />
      <rect x="21" y="47" width="32" height="25" rx="9" fill="#FEF3C7" />
      <line x1="25" y1="40" x2="34" y2="40" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="25" y1="50" x2="32" y2="50" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="25" y1="60" x2="34" y2="60" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
    </g>
    {/* Warm pastel butter burst rays */}
    <path d="M76 20l12-10" stroke="#FBBF24" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M83 36l15-3" stroke="#FBBF24" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M80 51l11 8" stroke="#34D399" strokeWidth="5.5" strokeLinecap="round" />
  </svg>
);

/** Adorable 3D-shaded smiling baby peeking gently over the top edge of white pastel cards */
export const PeekingBaby3D: React.FC<{ className?: string }> = ({
  className = 'w-36 h-32',
}) => (
  <svg
    viewBox="0 0 180 156"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`animate-mascot-nod ${className}`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="babySkin3D" cx="42%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#FFEADF" />
        <stop offset="62%" stopColor="#FCCAA9" />
        <stop offset="100%" stopColor="#E49B74" />
      </radialGradient>
      <radialGradient id="babyHand3D" cx="38%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#FFE8DC" />
        <stop offset="70%" stopColor="#F8C2A1" />
        <stop offset="100%" stopColor="#DC926C" />
      </radialGradient>
      <linearGradient id="babyHair3D" x1="65" y1="10" x2="115" y2="55" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9A6040" />
        <stop offset="100%" stopColor="#5C3420" />
      </linearGradient>
      <linearGradient id="babyShirt3D" x1="50" y1="100" x2="130" y2="148" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="55%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
      <radialGradient id="eyeIris3D" cx="35%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#543322" />
        <stop offset="65%" stopColor="#26130B" />
        <stop offset="100%" stopColor="#150A05" />
      </radialGradient>
      <filter id="babyDropShadow" x="-15%" y="-10%" width="130%" height="130%">
        <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#64748B" floodOpacity="0.22" />
      </filter>
    </defs>

    <g filter="url(#babyDropShadow)">
      <path
        d="M34 134c4-22 24-34 56-34s52 12 56 34v8H34v-8z"
        fill="url(#babyShirt3D)"
      />
      <path d="M58 106c10 10 54 10 64 0" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" fill="none" />

      <circle cx="43" cy="70" r="11" fill="url(#babySkin3D)" />
      <circle cx="43" cy="70" r="5.5" fill="#E9A380" fillOpacity="0.65" />
      <circle cx="137" cy="70" r="11" fill="url(#babySkin3D)" />
      <circle cx="137" cy="70" r="5.5" fill="#E9A380" fillOpacity="0.65" />

      <ellipse cx="90" cy="64" rx="46" ry="44" fill="url(#babySkin3D)" />

      <path
        d="M66 26c4-14 23-20 39-14 14 5 24 14 27 25-6-8-16-12-28-11-12 1-23-4-38 0z"
        fill="url(#babyHair3D)"
      />
      <path
        d="M84 14c-8 1-14 7-12 13 2 5 11 7 19 3 7-3 10-9 5-14"
        fill="url(#babyHair3D)"
      />

      <path d="M62 49c4-3 10-3 14-1" stroke="#6E412A" strokeWidth="3" strokeLinecap="round" />
      <path d="M104 48c4-2 10-2 14 1" stroke="#6E412A" strokeWidth="3" strokeLinecap="round" />

      <ellipse cx="70" cy="64" rx="10.5" ry="11.5" fill="#FFFFFF" />
      <ellipse cx="110" cy="64" rx="10.5" ry="11.5" fill="#FFFFFF" />
      <circle cx="71.5" cy="64.5" r="8" fill="url(#eyeIris3D)" />
      <circle cx="108.5" cy="64.5" r="8" fill="url(#eyeIris3D)" />
      <circle cx="69" cy="61" r="2.8" fill="#FFFFFF" />
      <circle cx="106" cy="61" r="2.8" fill="#FFFFFF" />
      <circle cx="74" cy="68" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />
      <circle cx="111" cy="68" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />

      <ellipse cx="55" cy="76" rx="8" ry="4.5" fill="#FDA4AF" fillOpacity="0.52" />
      <ellipse cx="125" cy="76" rx="8" ry="4.5" fill="#FDA4AF" fillOpacity="0.52" />

      <ellipse cx="90" cy="73" rx="4" ry="2.8" fill="#E39773" />

      <path d="M74 82c5 13 27 13 32 0-5-1.5-27-1.5-32 0z" fill="#7C2228" />
      <path d="M80 88c5 5 15 5 20 0-3-3-17-3-20 0z" fill="#FDA4AF" />
      <path d="M81 82.5h18" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.85" />

      <g>
        <rect x="44" y="128" width="9" height="19" rx="4.5" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="52" y="126" width="9.5" height="21" rx="4.7" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="60.5" y="127" width="9" height="20" rx="4.5" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="68.5" y="130" width="8.5" height="16" rx="4.2" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
      </g>
      <g>
        <rect x="103" y="130" width="8.5" height="16" rx="4.2" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="110.5" y="127" width="9" height="20" rx="4.5" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="118.5" y="126" width="9.5" height="21" rx="4.7" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
        <rect x="127" y="128" width="9" height="19" rx="4.5" fill="url(#babyHand3D)" stroke="#D9916B" strokeWidth="1.2" />
      </g>
    </g>
  </svg>
);

/** 3D Plush Teddy Bear with Soft Pastel Mint-Blue Bow Tie */
export const TeddyBear3D: React.FC<{ className?: string }> = ({
  className = 'w-24 h-24',
}) => (
  <svg
    viewBox="0 0 130 138"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="teddyFur3D" cx="38%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#F3CBA3" />
        <stop offset="60%" stopColor="#D69E6E" />
        <stop offset="100%" stopColor="#A96E43" />
      </radialGradient>
      <radialGradient id="teddyBelly3D" cx="45%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#FFF5E8" />
        <stop offset="100%" stopColor="#EED0AE" />
      </radialGradient>
      <linearGradient id="teddyBow3D" x1="40" y1="74" x2="90" y2="96" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
    </defs>

    <ellipse cx="65" cy="128" rx="42" ry="7" fill="#94A3B8" fillOpacity="0.22" />

    <ellipse cx="32" cy="96" rx="13" ry="11" transform="rotate(-24 32 96)" fill="url(#teddyFur3D)" />
    <ellipse cx="98" cy="96" rx="13" ry="11" transform="rotate(24 98 96)" fill="url(#teddyFur3D)" />

    <ellipse cx="65" cy="98" rx="30" ry="27" fill="url(#teddyFur3D)" />
    <ellipse cx="65" cy="100" rx="17" ry="17" fill="url(#teddyBelly3D)" />

    <ellipse cx="40" cy="119" rx="15" ry="11" transform="rotate(-14 40 119)" fill="url(#teddyFur3D)" />
    <ellipse cx="40" cy="120" rx="9" ry="6.5" transform="rotate(-14 40 120)" fill="url(#teddyBelly3D)" />
    <ellipse cx="90" cy="119" rx="15" ry="11" transform="rotate(14 90 119)" fill="url(#teddyFur3D)" />
    <ellipse cx="90" cy="120" rx="9" ry="6.5" transform="rotate(14 90 120)" fill="url(#teddyBelly3D)" />

    <circle cx="34" cy="28" r="13" fill="url(#teddyFur3D)" />
    <circle cx="35" cy="29" r="7" fill="#FBE5CB" />
    <circle cx="96" cy="28" r="13" fill="url(#teddyFur3D)" />
    <circle cx="95" cy="29" r="7" fill="#FBE5CB" />

    <ellipse cx="65" cy="51" rx="34" ry="30" fill="url(#teddyFur3D)" />
    <ellipse cx="65" cy="59" rx="15" ry="12" fill="url(#teddyBelly3D)" />

    <circle cx="51" cy="46" r="4.4" fill="#23140C" />
    <circle cx="49.5" cy="44.5" r="1.5" fill="#FFFFFF" />
    <circle cx="79" cy="46" r="4.4" fill="#23140C" />
    <circle cx="77.5" cy="44.5" r="1.5" fill="#FFFFFF" />

    <ellipse cx="65" cy="55" rx="5.5" ry="3.8" fill="#2B180E" />
    <ellipse cx="63.5" cy="53.8" rx="1.8" ry="1" fill="#FFFFFF" fillOpacity="0.6" />
    <path d="M65 59v4M59 64c2.5 3 9.5 3 12 0" stroke="#452717" strokeWidth="2.3" strokeLinecap="round" />

    <path d="M63 82l-18-8c-2.5 4.5-2.5 11.5 0 16l18-8z" fill="url(#teddyBow3D)" />
    <path d="M67 82l18-8c2.5 4.5 2.5 11.5 0 16l-18-8z" fill="url(#teddyBow3D)" />
    <circle cx="65" cy="82" r="5.5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.4" />
  </svg>
);

/** 3D Stacked Soft Pastel A/B/C Cubes */
export const ABCBlocks3D: React.FC<{ className?: string }> = ({
  className = 'w-24 h-20',
}) => (
  <svg
    viewBox="0 0 120 98"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="cubeBlue" x1="36" y1="6" x2="78" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
      <linearGradient id="cubeRed" x1="12" y1="46" x2="56" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FECACA" />
        <stop offset="100%" stopColor="#FB7185" />
      </linearGradient>
      <linearGradient id="cubeGreen" x1="60" y1="46" x2="104" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A7F3D0" />
        <stop offset="100%" stopColor="#34D399" />
      </linearGradient>
    </defs>

    <ellipse cx="60" cy="91" rx="48" ry="5" fill="#94A3B8" fillOpacity="0.22" />

    <rect x="14" y="48" width="42" height="40" rx="10" fill="url(#cubeRed)" stroke="#FFFFFF" strokeWidth="2" />
    <text x="35" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
      B
    </text>

    <rect x="62" y="48" width="42" height="40" rx="10" fill="url(#cubeGreen)" stroke="#FFFFFF" strokeWidth="2" />
    <text x="83" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
      C
    </text>

    <rect x="38" y="8" width="42" height="40" rx="10" fill="url(#cubeBlue)" stroke="#FFFFFF" strokeWidth="2" />
    <text x="59" y="36" textAnchor="middle" fill="#FFFFFF" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
      A
    </text>
  </svg>
);

/** 3D Butter-Yellow Toy Car */
export const YellowToyCar3D: React.FC<{ className?: string }> = ({
  className = 'w-24 h-16',
}) => (
  <svg
    viewBox="0 0 124 82"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="yellowCarTop" x1="25" y1="10" x2="90" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="carWindowBlue" x1="36" y1="18" x2="76" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="100%" stopColor="#7DD3FC" />
      </linearGradient>
    </defs>

    <ellipse cx="62" cy="73" rx="48" ry="6" fill="#94A3B8" fillOpacity="0.22" />

    <path
      d="M24 39l10-19c4-6 11-10 20-10h19c10 0 17 4 21 11l8 18z"
      fill="url(#yellowCarTop)"
    />
    <rect x="10" y="34" width="102" height="27" rx="13" fill="url(#yellowCarTop)" />
    <path d="M40 16h28" stroke="#FFFBEB" strokeWidth="3.5" strokeLinecap="round" strokeOpacity="0.9" />

    <path d="M34 36l6-14c2-3.5 5.5-5 10-5h10v19H34z" fill="url(#carWindowBlue)" />
    <path d="M65 17h10c4.5 0 8 1.8 10 5l6 14H65V17z" fill="url(#carWindowBlue)" />

    <ellipse cx="18" cy="46" rx="4" ry="5" fill="#FFFBEB" />

    <circle cx="35" cy="61" r="12" fill="#334155" />
    <circle cx="35" cy="61" r="6" fill="#E2E8F0" />
    <circle cx="35" cy="61" r="2.5" fill="#64748B" />

    <circle cx="89" cy="61" r="12" fill="#334155" />
    <circle cx="89" cy="61" r="6" fill="#E2E8F0" />
    <circle cx="89" cy="61" r="2.5" fill="#64748B" />
  </svg>
);

export const BabyMascotLogo: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="babyBlueGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop stopColor="#BAE6FD" />
        <stop offset="1" stopColor="#38BDF8" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#babyBlueGrad)" />
    <path
      d="M32 14C29.5 14 27.5 16 28 18.5C28.5 20.5 31 21 32.5 20C34 19 34 17 33 16"
      stroke="#1E293B"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle cx="32" cy="34" r="15" stroke="#1E293B" strokeWidth="2.8" fill="#FFFFFF" fillOpacity="0.65" />
    <circle cx="16.5" cy="34" r="2.8" fill="#1E293B" />
    <circle cx="47.5" cy="34" r="2.8" fill="#1E293B" />
    <circle cx="26.5" cy="32" r="2.1" fill="#1E293B" />
    <circle cx="37.5" cy="32" r="2.1" fill="#1E293B" />
    <circle cx="23.5" cy="36.5" r="2.2" fill="#FDA4AF" fillOpacity="0.7" />
    <circle cx="40.5" cy="36.5" r="2.2" fill="#FDA4AF" fillOpacity="0.7" />
    <path
      d="M26.5 38.5C28 41.2 36 41.2 37.5 38.5"
      stroke="#1E293B"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

/** Cute baby avatar styled in soft Baby Sky, Mint & Butter Yellow with continuous gentle nod */
export const NurseryBabyAvatar: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 88 88"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`animate-mascot-nod ${className}`}
    aria-hidden="true"
  >
    <circle cx="44" cy="46" r="36" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="2.5" />
    <ellipse cx="22" cy="60" rx="8" ry="5.5" transform="rotate(-24 22 60)" fill="#FDD3B4" stroke="#8C5B47" strokeWidth="1.8" />
    <ellipse cx="66" cy="60" rx="8" ry="5.5" transform="rotate(24 66 60)" fill="#FDD3B4" stroke="#8C5B47" strokeWidth="1.8" />
    <path
      d="M27 56c0-5 7.5-9 17-9s17 4 17 9v10c0 6-7.5 10-17 10s-17-4-17-10V56z"
      fill="#7DD3FC"
      stroke="#0284C7"
      strokeWidth="1.8"
    />
    <circle cx="24" cy="40" r="4.8" fill="#FDD3B4" stroke="#8C5B47" strokeWidth="1.8" />
    <circle cx="64" cy="40" r="4.8" fill="#FDD3B4" stroke="#8C5B47" strokeWidth="1.8" />
    <circle cx="44" cy="39" r="19" fill="#FFE2CE" stroke="#8C5B47" strokeWidth="1.8" />
    <path
      d="M25 32c2-12 11-18 20-18 11 0 18 7 19 18H25z"
      fill="#A7F3D0"
      stroke="#059669"
      strokeWidth="1.8"
    />
    <circle cx="63" cy="17" r="4" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
    <rect x="24" y="29" width="40" height="7" rx="3.5" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
    <circle cx="37" cy="39" r="2.3" fill="#2A170E" />
    <circle cx="51" cy="39" r="2.3" fill="#2A170E" />
    <circle cx="36.2" cy="38.2" r="0.9" fill="#FFFFFF" />
    <circle cx="50.2" cy="38.2" r="0.9" fill="#FFFFFF" />
    <ellipse cx="32" cy="43.5" rx="3.5" ry="2.2" fill="#FDA4AF" fillOpacity="0.65" />
    <ellipse cx="56" cy="43.5" rx="3.5" ry="2.2" fill="#FDA4AF" fillOpacity="0.65" />
    <path d="M38.5 45.5c2 4 9 4 11 0H38.5z" fill="#FB7185" stroke="#6E2A2A" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export const PastelBagHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12.5 13V10.5C12.5 7.46 14.96 5 18 5C21.04 5 23.5 7.46 23.5 10.5V13"
      stroke="#0284C7"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="royalBagBody" x1="7" y1="11" x2="29" y2="31" gradientUnits="userSpaceOnUse">
        <stop stopColor="#E0F2FE" />
        <stop offset="0.55" stopColor="#BAE6FD" />
        <stop offset="1" stopColor="#7DD3FC" />
      </linearGradient>
    </defs>
    <rect x="7" y="11" width="22" height="20" rx="6" fill="url(#royalBagBody)" stroke="#0284C7" strokeWidth="1.9" />
    <path
      d="M18 25.5s-4.8-3.1-4.8-6.2c0-1.65 1.32-2.8 2.85-2.8.95 0 1.6.48 1.95 1.15.35-.67 1-.15 1.95-1.15 1.53 0 2.85 1.15 2.85 2.8 0 3.1-4.8 6.2-4.8 6.2z"
      fill="#FDE047"
      stroke="#D97706"
      strokeWidth="1.1"
    />
  </svg>
);

export const WavingHandHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 52 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`animate-mascot-wave ${className}`}
    aria-hidden="true"
  >
    <path d="M5 17c1-4 4-7 8-8" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M35 34c2-2 3.5-4.5 4-7" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
    <path
      d="M15 27V14c0-1.8 1.4-3 3-3s3 1.2 3 3v8l.2-10c0-1.8 1.4-3 3-3s3 1.2 3 3v10l.5-8.5c0-1.7 1.4-2.8 3-2.8s2.8 1.3 2.8 3v11l2-5.5c.8-1.7 2.4-2.3 3.9-1.6 1.5.7 2 2.4 1.3 4.2l-3.6 9.6c-1.8 4.8-5.9 8-11 8-6 0-10.1-4.2-10.1-10.5V27z"
      fill="#FFD7B5"
      stroke="#7E5641"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M42.5 18.8s-4.7-3.1-4.7-6.1c0-1.6 1.25-2.8 2.8-2.8.85 0 1.55.45 1.9 1.15.35-.7 1.05-1.15 1.9-1.15 1.55 0 2.8 1.2 2.8 2.8 0 3-4.7 6.1-4.7 6.1z"
      fill="#FB7185"
      stroke="#BE123C"
      strokeWidth="1.3"
    />
  </svg>
);

export const CompareScaleBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <path d="M22 14v32" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
    <path d="M13 46h18" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M10 19h24" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M12 19L7.5 31h9L12 19z" stroke="#0284C7" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M6 31c1 4 11 4 12 0H6z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.8" />
    <circle cx="35" cy="30" r="12" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.6" />
    <circle cx="35" cy="30" r="8.5" fill="#F8FAFC" />
    <path d="M43.5 38.5L52 47" stroke="#0284C7" strokeWidth="3.8" strokeLinecap="round" />
    <path
      d="M35 24l1.7 3.7 4 .6-2.9 2.8.7 4-3.5-1.9-3.5 1.9.7-4-2.9-2.8 4-.6z"
      fill="#FDE047"
      stroke="#D97706"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

export const MagicWandStarIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="brightStarWandGrad" x1="16" y1="10" x2="40" y2="34" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FEF08A" />
        <stop offset="0.55" stopColor="#FDE047" />
        <stop offset="1" stopColor="#7DD3FC" />
      </linearGradient>
    </defs>
    <path d="M13 48L29 31" stroke="#0284C7" strokeWidth="5" strokeLinecap="round" />
    <path d="M13 48L29 31" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M33 10l4.3 8.8 9.7 1.4-7 6.8 1.6 9.6-8.6-4.5-8.6 4.5 1.6-9.6-7-6.8 9.7-1.4z"
      fill="url(#brightStarWandGrad)"
      stroke="#D97706"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M17 17v5M14.5 19.5h5" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M47 36v5M44.5 38.5h5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="48" cy="14" r="2.2" fill="#FDE047" />
  </svg>
);

export const StoryBookHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="13" y="10" width="32" height="40" rx="6" fill="#6EE7B7" stroke="#059669" strokeWidth="2" />
    <path d="M16 44h27v4H16c-1.5 0-2.5-1-2.5-2s1-2 2.5-2z" fill="#FFFFFF" stroke="#059669" strokeWidth="1.6" />
    <rect x="17" y="10" width="28" height="35" rx="5" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
    <path
      d="M31 35s-7.5-4.7-7.5-9.5c0-2.5 2-4.4 4.4-4.4 1.5 0 2.5.75 3.1 1.75.6-1 1.6-1.75 3.1-1.75 2.4 0 4.4 1.9 4.4 4.4 0 4.8-7.5 9.5-7.5 9.5z"
      fill="#FB7185"
      stroke="#BE123C"
      strokeWidth="1.5"
    />
    <path d="M48 16v4M46 18h4" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
    <circle cx="11" cy="24" r="2" fill="#34D399" />
  </svg>
);

export const PandaCharacterBadge: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <circle cx="12" cy="13" r="5" fill="#334155" stroke="#1E293B" strokeWidth="1.6" />
    <circle cx="32" cy="13" r="5" fill="#334155" stroke="#1E293B" strokeWidth="1.6" />
    <ellipse cx="22" cy="24" rx="14" ry="12" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
    <ellipse cx="16.5" cy="22" rx="2.4" ry="2.8" fill="#1E293B" />
    <ellipse cx="27.5" cy="22" rx="2.4" ry="2.8" fill="#1E293B" />
    <circle cx="13" cy="26" r="2.2" fill="#FDA4AF" fillOpacity="0.75" />
    <circle cx="31" cy="26" r="2.2" fill="#FDA4AF" fillOpacity="0.75" />
    <ellipse cx="22" cy="25.5" rx="2" ry="1.4" fill="#1E293B" />
    <path d="M19.5 28.2c1.2 1.4 3.8 1.4 5 0" stroke="#1E293B" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const StarCharacterBadge: React.FC<{
  variant?: 'yellow' | 'lavender';
  className?: string;
}> = ({ variant = 'yellow', className = 'w-9 h-9' }) => {
  const fill = variant === 'yellow' ? '#FDE047' : '#A7F3D0';
  const stroke = variant === 'yellow' ? '#D97706' : '#059669';
  const cheek = variant === 'yellow' ? '#FDA4AF' : '#7DD3FC';
  return (
    <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path
        d="M22 5l4.9 9.7 10.7 1.6-7.7 7.6 1.8 10.6L22 29.5l-9.7 5 1.8-10.6-7.7-7.6 10.7-1.6z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="21" r="1.4" fill="#1E293B" />
      <circle cx="26" cy="21" r="1.4" fill="#1E293B" />
      <circle cx="15.8" cy="23.5" r="1.7" fill={cheek} fillOpacity="0.75" />
      <circle cx="28.2" cy="23.5" r="1.7" fill={cheek} fillOpacity="0.75" />
      <path d="M19.5 24.5c1.2 1.4 3.8 1.4 5 0" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

/** Soft pastel cloud crest sitting under active navigation indicator */
export const ScallopedCloudWave: React.FC<{ className?: string }> = ({ className = 'w-20 h-3.5' }) => (
  <svg
    viewBox="0 0 96 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
    preserveAspectRatio="none"
  >
    <path
      d="M4 16c2-5 7-7 13-5 4-7 13-9 21-4 6-6 15-6 21 0 7-5 17-3 21 4 6-2 11 0 13 5H4z"
      fill="#38BDF8"
    />
    <path
      d="M12 16c2-3.5 6-5 11-3.5 3.5-5 11-6 17-2.5 5-4.5 12-4.5 17 0 6-3.5 13.5-2.5 17 2.5 5-1.5 9 0 11 3.5H12z"
      fill="#A7F3D0"
      fillOpacity="0.9"
    />
  </svg>
);

/** Decorative 3D stars and playful corner elements framing cards across the app */
export const NurseryCornerDecorations: React.FC = () => (
  <div className="pointer-events-none select-none" aria-hidden="true">
    <PeekingBaby3D className="hidden sm:block absolute -top-20 right-4 w-32 h-28 z-20" />

    <svg
      viewBox="0 0 38 38"
      className="absolute -top-4 left-6 w-8 h-8 z-20 animate-baby-twinkle drop-shadow-[0_2px_6px_rgba(251,191,36,0.35)]"
    >
      <path
        d="M19 3l4.3 8.8 9.7 1.4-7 6.8 1.6 9.6-8.6-4.5-8.6 4.5 1.6-9.6-7-6.8 9.7-1.4z"
        fill="#FDE047"
        stroke="#D97706"
        strokeWidth="1.6"
      />
    </svg>

    <TeddyBear3D className="hidden lg:block absolute -bottom-5 -left-10 w-20 h-22 z-20 animate-baby-float-a" />
    <YellowToyCar3D className="hidden lg:block absolute -bottom-4 -right-6 w-20 h-14 z-20 animate-baby-float-c" />
  </div>
);

export const TierBadgeIcon: React.FC<{ tier: PriceTier; className?: string }> = ({
  tier,
  className = 'w-5 h-5',
}) => {
  if (tier === 'GOLD') {
    return <Crown className={`${className} text-amber-500 fill-amber-300`} />;
  }
  if (tier === 'PLATINUM') {
    return <Star className={`${className} text-sky-600 fill-sky-300`} />;
  }
  return <Gem className={`${className} text-emerald-600 fill-emerald-200`} />;
};

export const CategoryIconBadge: React.FC<{ slug: CategorySlug; className?: string }> = ({
  slug,
  className = 'w-6 h-6',
}) => {
  switch (slug) {
    case 'botol-susu':
      return <Milk className={`${className} text-sky-600`} />;
    case 'susu-bayi':
      return <Package className={`${className} text-blue-600`} />;
    case 'popok':
      return <Baby className={`${className} text-teal-600`} />;
    case 'skincare-bayi':
      return <Droplets className={`${className} text-indigo-600`} />;
    case 'dot-bayi':
      return <Sparkles className={`${className} text-cyan-600`} />;
    case 'perlengkapan-makan':
      return <Utensils className={`${className} text-amber-600`} />;
    case 'perlengkapan-ibu-bayi':
      return <HeartHandshake className={`${className} text-rose-500`} />;
    case 'perlengkapan-jalan-bayi':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`${className} text-sky-600`}
          aria-hidden="true"
        >
          <path d="M5 6h2l2.5 8h7.5l2-5H9" />
          <path d="M10 9V5a4 4 0 0 1 6.8-2.8L19 4.5" />
          <circle cx="10" cy="18.5" r="2" />
          <circle cx="17.5" cy="18.5" r="2" />
        </svg>
      );
    default:
      return <Baby className={`${className} text-sky-600`} />;
  }
};

export const PriorityIcon: React.FC<{ id: string; className?: string }> = ({
  id,
  className = 'w-5 h-5',
}) => {
  switch (id) {
    case 'harga-hemat':
      return <Tag className={`${className} text-amber-600`} />;
    case 'kualitas-bahan':
      return <Award className={`${className} text-sky-600`} />;
    case 'anti-kolik':
      return <ShieldCheck className={`${className} text-indigo-600`} />;
    case 'mudah-dibersihkan':
      return <Droplets className={`${className} text-cyan-600`} />;
    case 'ukuran-ekonomis':
      return <Package className={`${className} text-emerald-600`} />;
    default:
      return <Sparkles className={`${className} text-sky-600`} />;
  }
};

/** Friendly pastel smiling baby emblem for top header & compact cards */
export const LoginBabyFaceIcon: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="iconBabyFace3D" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#FFEADF" />
        <stop offset="70%" stopColor="#FBC6A4" />
        <stop offset="100%" stopColor="#E1956E" />
      </radialGradient>
    </defs>
    <circle cx="42" cy="42" r="38" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="2.8" />
    <circle cx="17" cy="44" r="6" fill="url(#iconBabyFace3D)" />
    <circle cx="67" cy="44" r="6" fill="url(#iconBabyFace3D)" />
    <circle cx="42" cy="43" r="24" fill="url(#iconBabyFace3D)" />
    <path d="M36 18c2-5 11-6 15-1 3 3 2 7-2 8-4 1-10-1-13-7z" fill="#7C4B32" />
    <circle cx="33" cy="42" r="3.6" fill="#2A170E" />
    <circle cx="51" cy="42" r="3.6" fill="#2A170E" />
    <circle cx="31.8" cy="40.8" r="1.3" fill="#FFFFFF" />
    <circle cx="49.8" cy="40.8" r="1.3" fill="#FFFFFF" />
    <ellipse cx="26.5" cy="47.5" rx="4.5" ry="2.8" fill="#FDA4AF" fillOpacity="0.6" />
    <ellipse cx="57.5" cy="47.5" rx="4.5" ry="2.8" fill="#FDA4AF" fillOpacity="0.6" />
    <path d="M35.5 50.5c2.2 5 10.8 5 13 0H35.5z" fill="#FB7185" stroke="#6E2A2A" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

export const PastelPadlockIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <path
      d="M7.5 10.5V7.8C7.5 5.2 9.5 3.2 12 3.2C14.5 3.2 16.5 5.2 16.5 7.8V10.5"
      stroke="#0284C7"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <rect x="5" y="10" width="14" height="10.5" rx="3" fill="#E0F2FE" stroke="#64748B" strokeWidth="1.5" />
    <circle cx="12" cy="14.7" r="1.3" fill="#334155" />
    <path d="M12 16v2" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const LoginCornerDecorations: React.FC = () => (
  <div className="pointer-events-none select-none" aria-hidden="true">
    <PeekingBaby3D className="absolute -top-24 -right-2 sm:-top-28 sm:right-2 w-36 h-32 sm:w-40 sm:h-36 z-20" />
  </div>
);

export const LoginFooterFlorals: React.FC = () => null;

/** Crisp soft pastel stars framing Catalog cards */
export const CatalogCardDecorations: React.FC<{ variant?: number }> = ({ variant = 0 }) => {
  const mode = Math.abs(variant) % 4;

  if (mode === 0) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        <svg viewBox="0 0 28 28" className="absolute -top-2.5 right-3 w-5 h-5 z-20 animate-baby-twinkle">
          <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FDE047" stroke="#D97706" strokeWidth="1.3" />
        </svg>
      </div>
    );
  }

  if (mode === 1) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="absolute -top-2 -right-2 w-4.5 h-4.5 z-20 animate-baby-twinkle">
          <path d="M12 2l2.6 5.5 6 .9-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.2 6-.9z" fill="#A7F3D0" stroke="#059669" strokeWidth="1.3" />
        </svg>
      </div>
    );
  }

  if (mode === 2) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        <svg viewBox="0 0 28 28" className="absolute -top-2.5 right-3 w-5 h-5 z-20 animate-baby-twinkle">
          <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.3" />
        </svg>
      </div>
    );
  }

  return (
    <div className="pointer-events-none select-none" aria-hidden="true">
      <svg viewBox="0 0 28 28" className="absolute -top-2.5 left-3 w-5 h-5 z-20 animate-baby-twinkle">
        <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.3" />
      </svg>
    </div>
  );
};

/** Pastel mint/sky flask badge matching the Trial Account button */
export const PastelSparkleKeyIcon: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <path d="M10.5 5h7" stroke="#1E293B" strokeWidth="2.1" strokeLinecap="round" />
    <path
      d="M11.5 5v5.5L6.5 20c-.8 1.5.3 3.2 2 3.2h11c1.7 0 2.8-1.7 2-3.2l-5-9.5V5"
      fill="#FFFFFF"
      stroke="#1E293B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M8.5 17.5h11l1.8 3.2c.4.8-.2 1.6-1.1 1.6H7.8c-.9 0-1.5-.8-1.1-1.6l1.8-3.2z" fill="#6EE7B7" />
    <circle cx="12" cy="19.8" r="1" fill="#1E293B" />
    <circle cx="16" cy="20.4" r="0.8" fill="#1E293B" />
  </svg>
);
