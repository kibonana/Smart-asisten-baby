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
        <stop stopColor="#3B82F6" />
        <stop offset="1" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#babyBlueGrad)" />
    <path
      d="M32 14C29.5 14 27.5 16 28 18.5C28.5 20.5 31 21 32.5 20C34 19 34 17 33 16"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle cx="32" cy="34" r="15" stroke="#FFFFFF" strokeWidth="3" fill="#EFF6FF" fillOpacity="0.18" />
    <circle cx="16.5" cy="34" r="2.8" fill="#FFFFFF" />
    <circle cx="47.5" cy="34" r="2.8" fill="#FFFFFF" />
    <circle cx="26.5" cy="32" r="2.1" fill="#FFFFFF" />
    <circle cx="37.5" cy="32" r="2.1" fill="#FFFFFF" />
    <circle cx="23.5" cy="36.5" r="2" fill="#93C5FD" fillOpacity="0.7" />
    <circle cx="40.5" cy="36.5" r="2" fill="#93C5FD" fillOpacity="0.7" />
    <path
      d="M26.5 38.5C28 41.2 36 41.2 37.5 38.5"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
);

/** Smiling baby with pastel blue & butter-yellow sleepy cap matching the Beranda mockup */
export const NurseryBabyAvatar: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 88 88"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Soft halo circle behind baby */}
    <circle cx="44" cy="46" r="36" fill="#EAF5FF" stroke="#CBE4FA" strokeWidth="2" />
    {/* Little arms */}
    <ellipse cx="22" cy="60" rx="8" ry="5.5" transform="rotate(-24 22 60)" fill="#FDD9C4" stroke="#8C5B47" strokeWidth="1.8" />
    <ellipse cx="66" cy="60" rx="8" ry="5.5" transform="rotate(24 66 60)" fill="#FDD9C4" stroke="#8C5B47" strokeWidth="1.8" />
    {/* Baby diaper / body */}
    <path
      d="M27 56c0-5 7.5-9 17-9s17 4 17 9v10c0 6-7.5 10-17 10s-17-4-17-10V56z"
      fill="#FFFFFF"
      stroke="#8C5B47"
      strokeWidth="1.8"
    />
    <path d="M29 61h30v5c0 4.5-6.7 8-15 8s-15-3.5-15-8v-5z" fill="#D4EBFF" />
    {/* Baby ears */}
    <circle cx="24" cy="40" r="4.8" fill="#FDD9C4" stroke="#8C5B47" strokeWidth="1.8" />
    <circle cx="64" cy="40" r="4.8" fill="#FDD9C4" stroke="#8C5B47" strokeWidth="1.8" />
    {/* Baby face */}
    <circle cx="44" cy="39" r="19" fill="#FFE2CE" stroke="#8C5B47" strokeWidth="1.8" />
    {/* Sleepy pastel blue & yellow cap */}
    <path
      d="M25 32c2-12 11-18 20-18 11 0 18 7 19 18H25z"
      fill="#85C7F2"
      stroke="#5C7FA3"
      strokeWidth="1.8"
    />
    <path
      d="M44 14c7-5 15-4 18 2-4 1-8 2-11 5"
      fill="#85C7F2"
      stroke="#5C7FA3"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="63" cy="17" r="4" fill="#FFE082" stroke="#D99B26" strokeWidth="1.5" />
    <rect x="24" y="29" width="40" height="7" rx="3.5" fill="#FFE394" stroke="#D99B26" strokeWidth="1.5" />
    {/* Happy squinting eyes & rosy cheeks */}
    <path d="M34 39c1.5-2.2 4.5-2.2 6 0" stroke="#6E4434" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M48 39c1.5-2.2 4.5-2.2 6 0" stroke="#6E4434" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="32" cy="43.5" rx="3.5" ry="2.2" fill="#FDA4AF" fillOpacity="0.65" />
    <ellipse cx="56" cy="43.5" rx="3.5" ry="2.2" fill="#FDA4AF" fillOpacity="0.65" />
    {/* Big joyful open smile */}
    <path d="M38.5 45.5c2 3.8 9 3.8 11 0H38.5z" fill="#F472B6" stroke="#6E4434" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/** Pastel shopping bag with heart icon used in "Belanja Sekarang" header pill & peach consumer CTA */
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
      stroke="#5C6B80"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <rect x="7" y="11" width="22" height="20" rx="5" fill="#D6ECFF" stroke="#5C7A99" strokeWidth="2" />
    <path
      d="M7 16c0-2.76 2.24-5 5-5h12c2.76 0 5 2.24 5 5v10c0 2.76-2.24 5-5 5H12c-2.76 0-5-2.24-5-5V16z"
      fill="url(#pastelBagBody)"
    />
    <defs>
      <linearGradient id="pastelBagBody" x1="7" y1="11" x2="29" y2="31" gradientUnits="userSpaceOnUse">
        <stop stopColor="#CBE5FF" />
        <stop offset="0.55" stopColor="#E4D7FF" />
        <stop offset="1" stopColor="#FFD2E2" />
      </linearGradient>
    </defs>
    <rect x="7" y="11" width="22" height="20" rx="5" stroke="#5C7A99" strokeWidth="1.9" />
    <path
      d="M18 25.5s-4.8-3.1-4.8-6.2c0-1.65 1.32-2.8 2.85-2.8.95 0 1.6.48 1.95 1.15.35-.67 1-.15 1.95-1.15 1.53 0 2.85 1.15 2.85 2.8 0 3.1-4.8 6.2-4.8 6.2z"
      fill="#FF8A8A"
      stroke="#D45757"
      strokeWidth="1.1"
    />
  </svg>
);

/** Friendly waving hand + peach heart beside "Hallo Ayah Bunda!" */
export const WavingHandHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 52 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Motion arcs */}
    <path d="M5 17c1-4 4-7 8-8" stroke="#6E8299" strokeWidth="2" strokeLinecap="round" />
    <path d="M35 34c2-2 3.5-4.5 4-7" stroke="#6E8299" strokeWidth="2" strokeLinecap="round" />
    {/* Waving hand */}
    <path
      d="M15 27V14c0-1.8 1.4-3 3-3s3 1.2 3 3v8l.2-10c0-1.8 1.4-3 3-3s3 1.2 3 3v10l.5-8.5c0-1.7 1.4-2.8 3-2.8s2.8 1.3 2.8 3v11l2-5.5c.8-1.7 2.4-2.3 3.9-1.6 1.5.7 2 2.4 1.3 4.2l-3.6 9.6c-1.8 4.8-5.9 8-11 8-6 0-10.1-4.2-10.1-10.5V27z"
      fill="#FFD2A8"
      stroke="#7E5641"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    {/* Coral heart */}
    <path
      d="M42.5 18.8s-4.7-3.1-4.7-6.1c0-1.6 1.25-2.8 2.8-2.8.85 0 1.55.45 1.9 1.15.35-.7 1.05-1.15 1.9-1.15 1.55 0 2.8 1.2 2.8 2.8 0 3-4.7 6.1-4.7 6.1z"
      fill="#FF8674"
      stroke="#C94F3D"
      strokeWidth="1.4"
    />
  </svg>
);

/** Balance scale + star magnifier for "Bandingkan Produk" */
export const CompareScaleBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    {/* Scale pillar & base */}
    <path d="M22 14v32" stroke="#D98B3A" strokeWidth="3" strokeLinecap="round" />
    <path d="M13 46h18" stroke="#D98B3A" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M10 19h24" stroke="#D98B3A" strokeWidth="2.8" strokeLinecap="round" />
    {/* Left scale pan */}
    <path d="M12 19L7.5 31h9L12 19z" stroke="#7A8CA3" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M6 31c1 4 11 4 12 0H6z" fill="#FFE09C" stroke="#D98B3A" strokeWidth="1.8" />
    {/* Magnifying glass with star */}
    <circle cx="35" cy="30" r="12" fill="#DDF0FF" stroke="#6B7FA6" strokeWidth="2.8" />
    <circle cx="35" cy="30" r="8.5" fill="#F2F9FF" />
    <path d="M43.5 38.5L52 47" stroke="#8B7BB8" strokeWidth="4" strokeLinecap="round" />
    <path
      d="M35 24l1.7 3.7 4 .6-2.9 2.8.7 4-3.5-1.9-3.5 1.9.7-4-2.9-2.8 4-.6z"
      fill="#FFD56B"
      stroke="#CC8C29"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

/** Magic rainbow star wand for "Dapatkan Rekomendasi" */
export const MagicWandStarIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="pastelStarWandGrad" x1="16" y1="10" x2="40" y2="34" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FF9BB8" />
        <stop offset="0.5" stopColor="#FFE17D" />
        <stop offset="1" stopColor="#85DCFF" />
      </linearGradient>
    </defs>
    {/* Wand handle */}
    <path d="M13 48L29 31" stroke="#A78BFA" strokeWidth="5.2" strokeLinecap="round" />
    <path d="M13 48L29 31" stroke="#C4B5FD" strokeWidth="2.2" strokeLinecap="round" />
    {/* Star head */}
    <path
      d="M33 10l4.3 8.8 9.7 1.4-7 6.8 1.6 9.6-8.6-4.5-8.6 4.5 1.6-9.6-7-6.8 9.7-1.4z"
      fill="url(#pastelStarWandGrad)"
      stroke="#6C7EA0"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Little sparkles */}
    <path d="M17 17v5M14.5 19.5h5" stroke="#F472B6" strokeWidth="2" strokeLinecap="round" />
    <path d="M47 36v5M44.5 38.5h5" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
    <circle cx="48" cy="14" r="2.2" fill="#FBBF24" />
  </svg>
);

/** Open storybook with pink heart for "Lihat Informasi Lengkap" */
export const StoryBookHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    {/* Back cover */}
    <rect x="13" y="10" width="32" height="40" rx="5" fill="#9BC9FF" stroke="#627F9E" strokeWidth="2" />
    {/* White page edge */}
    <path d="M16 44h27v4H16c-1.5 0-2.5-1-2.5-2s1-2 2.5-2z" fill="#FFFDF9" stroke="#627F9E" strokeWidth="1.6" />
    {/* Cover front */}
    <rect x="17" y="10" width="28" height="35" rx="4" fill="#CBE4FF" stroke="#627F9E" strokeWidth="2" />
    {/* Cute pink heart on book */}
    <path
      d="M31 35s-7.5-4.7-7.5-9.5c0-2.5 2-4.4 4.4-4.4 1.5 0 2.5.75 3.1 1.75.6-1 1.6-1.75 3.1-1.75 2.4 0 4.4 1.9 4.4 4.4 0 4.8-7.5 9.5-7.5 9.5z"
      fill="#FFA8B8"
      stroke="#C9647A"
      strokeWidth="1.8"
    />
    {/* Tiny sparkles */}
    <path d="M48 16v4M46 18h4" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="11" cy="24" r="2" fill="#F472B6" />
  </svg>
);

/** Cute round panda/bear badge for right side of "Bandingkan Produk" */
export const PandaCharacterBadge: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <circle cx="12" cy="13" r="5" fill="#786A65" stroke="#5A4E49" strokeWidth="1.6" />
    <circle cx="32" cy="13" r="5" fill="#786A65" stroke="#5A4E49" strokeWidth="1.6" />
    <ellipse cx="22" cy="24" rx="14" ry="12" fill="#FFFDF9" stroke="#6E625D" strokeWidth="1.8" />
    <ellipse cx="16.5" cy="22" rx="2.4" ry="2.8" fill="#5A4E49" />
    <ellipse cx="27.5" cy="22" rx="2.4" ry="2.8" fill="#5A4E49" />
    <circle cx="13" cy="26" r="2.2" fill="#FDA4AF" fillOpacity="0.6" />
    <circle cx="31" cy="26" r="2.2" fill="#FDA4AF" fillOpacity="0.6" />
    <ellipse cx="22" cy="25.5" rx="2" ry="1.4" fill="#5A4E49" />
    <path d="M19.5 28.2c1.2 1.4 3.8 1.4 5 0" stroke="#5A4E49" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Cute smiling pastel star badge for right side of recommendation & full info buttons */
export const StarCharacterBadge: React.FC<{
  variant?: 'yellow' | 'lavender';
  className?: string;
}> = ({ variant = 'yellow', className = 'w-9 h-9' }) => {
  const fill = variant === 'yellow' ? '#FFD86B' : '#D9C7FF';
  const stroke = variant === 'yellow' ? '#B97E1F' : '#7D68B0';
  const cheek = variant === 'yellow' ? '#FCA5A5' : '#F9A8D4';
  return (
    <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path
        d="M22 5l4.9 9.7 10.7 1.6-7.7 7.6 1.8 10.6L22 29.5l-9.7 5 1.8-10.6-7.7-7.6 10.7-1.6z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="21" r="1.4" fill="#4A3F35" />
      <circle cx="26" cy="21" r="1.4" fill="#4A3F35" />
      <circle cx="15.8" cy="23.5" r="1.7" fill={cheek} fillOpacity="0.7" />
      <circle cx="28.2" cy="23.5" r="1.7" fill={cheek} fillOpacity="0.7" />
      <path d="M19.5 24.5c1.2 1.4 3.8 1.4 5 0" stroke="#4A3F35" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

/** Sky-blue scalloped cloud crest sitting under active top navigation tab */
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
      fill="#9ED3FF"
    />
    <path
      d="M12 16c2-3.5 6-5 11-3.5 3.5-5 11-6 17-2.5 5-4.5 12-4.5 17 0 6-3.5 13.5-2.5 17 2.5 5-1.5 9 0 11 3.5H12z"
      fill="#CBE8FF"
      fillOpacity="0.75"
    />
  </svg>
);

/** Decorative pastel storybook corners peeking gracefully around the Beranda card */
export const NurseryCornerDecorations: React.FC = () => (
  <div className="pointer-events-none select-none" aria-hidden="true">
    {/* Top-left pastel rainbow hot air balloon */}
    <svg
      viewBox="0 0 110 130"
      className="absolute -top-6 -left-5 sm:-top-8 sm:-left-9 w-20 sm:w-28 lg:w-32 drop-shadow-xs z-20 animate-baby-float-a"
    >
      <path d="M18 52c0-22 16-38 36-38s36 16 36 38c0 16-12 31-24 38H42C30 83 18 68 18 52z" fill="#FFE0A3" stroke="#7A6558" strokeWidth="2.2" />
      <path d="M54 14c12 8 18 22 18 38 0 14-7 27-14 38h8c12-7 24-22 24-38 0-22-16-38-36-38z" fill="#BCE3C5" stroke="#7A6558" strokeWidth="1.8" />
      <path d="M54 14c-12 8-18 22-18 38 0 14 7 27 14 38h-8C30 83 18 68 18 52c0-22 16-38 36-38z" fill="#FFB5C5" stroke="#7A6558" strokeWidth="1.8" />
      <path d="M44 90l3 14M64 90l-3 14" stroke="#8C6B53" strokeWidth="2" />
      <rect x="43" y="103" width="22" height="15" rx="4" fill="#D9A97E" stroke="#7A5A42" strokeWidth="2" />
    </svg>

    {/* Top-right pastel hot air balloon */}
    <svg
      viewBox="0 0 110 130"
      className="absolute -top-4 -right-4 sm:-top-7 sm:-right-8 w-20 sm:w-28 lg:w-32 drop-shadow-xs z-20 animate-baby-float-b"
      style={{ animationDelay: '-2.5s' }}
    >
      <path d="M18 52c0-22 16-38 36-38s36 16 36 38c0 16-12 31-24 38H42C30 83 18 68 18 52z" fill="#B5E0FA" stroke="#6E6B7B" strokeWidth="2.2" />
      <path d="M54 14c-10 8-15 22-15 38 0 14 5 27 11 38h8c6-11 11-24 11-38 0-16-5-30-15-38z" fill="#FFF0A8" stroke="#6E6B7B" strokeWidth="1.8" />
      <path d="M36 19c-11 7-18 19-18 33 0 16 12 31 24 38h6C40 79 34 66 34 52c0-13 4-25 10-33z" fill="#FFB7C5" stroke="#6E6B7B" strokeWidth="1.8" />
      <path d="M44 90l3 14M64 90l-3 14" stroke="#8C6B53" strokeWidth="2" />
      <rect x="43" y="103" width="22" height="15" rx="4" fill="#C99A70" stroke="#7A5A42" strokeWidth="2" />
    </svg>

    {/* Mid-left pastel baby rattle */}
    <svg
      viewBox="0 0 90 95"
      className="absolute top-[41%] -left-4 sm:-left-7 w-14 sm:w-18 z-20 animate-baby-sway"
      style={{ animationDelay: '-1.8s' }}
    >
      <circle cx="44" cy="30" r="19" fill="#BBE3FA" stroke="#687B94" strokeWidth="2.2" />
      <circle cx="44" cy="30" r="11" fill="#FDE1EA" stroke="#687B94" strokeWidth="1.8" />
      <rect x="38" y="48" width="12" height="28" rx="6" fill="#FFE6A3" stroke="#8C6E45" strokeWidth="2" />
      <circle cx="44" cy="80" r="7" fill="#FFB8C6" stroke="#8C6E45" strokeWidth="2" />
    </svg>

    {/* Lower-left cute pastel giraffe peeking */}
    <svg
      viewBox="0 0 95 130"
      className="absolute bottom-[10%] -left-5 sm:-left-8 w-16 sm:w-22 z-20 animate-baby-float-c"
    >
      {/* Body & long neck */}
      <path d="M20 75c12-4 22-4 28 8v35H20V75z" fill="#FFE394" stroke="#7C5E3E" strokeWidth="2" />
      <path d="M35 38l14 4-4 38H31l4-42z" fill="#FFE394" stroke="#7C5E3E" strokeWidth="2" />
      {/* Spots */}
      <circle cx="38" cy="56" r="4" fill="#E39B58" />
      <circle cx="33" cy="90" r="5" fill="#E39B58" />
      {/* Head & horns */}
      <line x1="38" y1="16" x2="36" y2="25" stroke="#7C5E3E" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="48" y1="16" x2="49" y2="25" stroke="#7C5E3E" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="37" cy="14" r="3" fill="#E39B58" />
      <circle cx="48" cy="14" r="3" fill="#E39B58" />
      <ellipse cx="44" cy="31" rx="14" ry="12" fill="#FFE394" stroke="#7C5E3E" strokeWidth="2" />
      <ellipse cx="50" cy="35" rx="9" ry="6.5" fill="#FFECC0" stroke="#7C5E3E" strokeWidth="1.6" />
      <circle cx="40" cy="28" r="2" fill="#4E3828" />
      <circle cx="49" cy="28" r="2" fill="#4E3828" />
      <path d="M47 37c2 1.8 4.5 1.8 6 0" stroke="#5A402D" strokeWidth="1.6" strokeLinecap="round" />
    </svg>

    {/* Mid-right cute plush teddy bear peeking */}
    <svg
      viewBox="0 0 100 110"
      className="absolute top-[33%] -right-5 sm:-right-8 w-16 sm:w-24 z-20 animate-baby-float-a"
      style={{ animationDelay: '-3.5s' }}
    >
      <circle cx="32" cy="24" r="8" fill="#D59A6A" stroke="#6E4A30" strokeWidth="2" />
      <circle cx="64" cy="24" r="8" fill="#D59A6A" stroke="#6E4A30" strokeWidth="2" />
      <ellipse cx="48" cy="74" rx="22" ry="24" fill="#D59A6A" stroke="#6E4A30" strokeWidth="2" />
      <ellipse cx="48" cy="76" rx="12" ry="14" fill="#F6DEC5" />
      <circle cx="48" cy="40" r="21" fill="#D59A6A" stroke="#6E4A30" strokeWidth="2" />
      <ellipse cx="48" cy="45" rx="9.5" ry="7.5" fill="#F6DEC5" />
      <circle cx="40" cy="37" r="2.2" fill="#3D2818" />
      <circle cx="56" cy="37" r="2.2" fill="#3D2818" />
      <ellipse cx="48" cy="43" rx="3" ry="2" fill="#5B3922" />
      <path d="M44.5 47c2 1.8 5 1.8 7 0" stroke="#5B3922" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="35" cy="43" r="2.8" fill="#FDA4AF" fillOpacity="0.6" />
      <circle cx="61" cy="43" r="2.8" fill="#FDA4AF" fillOpacity="0.6" />
    </svg>

    {/* Bottom-right cute pastel bunny peeking */}
    <svg
      viewBox="0 0 95 115"
      className="absolute bottom-[4%] -right-4 sm:-right-7 w-16 sm:w-22 z-20 animate-baby-float-b"
      style={{ animationDelay: '-4.2s' }}
    >
      {/* Ears */}
      <ellipse cx="38" cy="24" rx="7" ry="18" transform="rotate(-10 38 24)" fill="#F9E5D9" stroke="#7A6258" strokeWidth="2" />
      <ellipse cx="56" cy="24" rx="7" ry="18" transform="rotate(10 56 24)" fill="#F9E5D9" stroke="#7A6258" strokeWidth="2" />
      <ellipse cx="38" cy="25" rx="3.2" ry="11" transform="rotate(-10 38 25)" fill="#FFC4D0" />
      <ellipse cx="56" cy="25" rx="3.2" ry="11" transform="rotate(10 56 25)" fill="#FFC4D0" />
      {/* Body & Head */}
      <ellipse cx="48" cy="84" rx="20" ry="22" fill="#F9E5D9" stroke="#7A6258" strokeWidth="2" />
      <ellipse cx="48" cy="84" rx="11" ry="13" fill="#FFF8F3" />
      <circle cx="48" cy="52" r="19" fill="#F9E5D9" stroke="#7A6258" strokeWidth="2" />
      <circle cx="41" cy="50" r="2" fill="#4A3830" />
      <circle cx="55" cy="50" r="2" fill="#4A3830" />
      <circle cx="37" cy="54" r="2.8" fill="#FDA4AF" fillOpacity="0.65" />
      <circle cx="59" cy="54" r="2.8" fill="#FDA4AF" fillOpacity="0.65" />
      <ellipse cx="48" cy="54.5" rx="2.3" ry="1.6" fill="#F48FB1" />
      <path d="M44.5 57.5c1.8 1.6 5.2 1.6 7 0" stroke="#5D463C" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  </div>
);

export const TierBadgeIcon: React.FC<{ tier: PriceTier; className?: string }> = ({
  tier,
  className = 'w-5 h-5',
}) => {
  if (tier === 'GOLD') {
    return <Crown className={`${className} text-amber-500 fill-amber-400`} />;
  }
  if (tier === 'PLATINUM') {
    return <Star className={`${className} text-[#1D63DC] fill-[#3B82F6]`} />;
  }
  return <Gem className={`${className} text-violet-600 fill-violet-200`} />;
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
      return <Sparkles className={`${className} text-blue-600`} />;
  }
};

/** Cheerful smiling baby face inside soft cream halo for the Login header */
export const LoginBabyFaceIcon: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <circle cx="42" cy="42" r="38" fill="#FFFDF9" stroke="#B7D9F7" strokeWidth="2.5" />
    {/* Ears */}
    <circle cx="17" cy="44" r="6" fill="#FFE0CE" stroke="#7A4E3E" strokeWidth="2.2" />
    <circle cx="67" cy="44" r="6" fill="#FFE0CE" stroke="#7A4E3E" strokeWidth="2.2" />
    {/* Baby head */}
    <circle cx="42" cy="43" r="24" fill="#FFE5D4" stroke="#7A4E3E" strokeWidth="2.2" />
    {/* Soft top curl */}
    <path
      d="M42 19c-4.5 0-7.5 3.5-6 7 1.4 3 5.5 3.2 7.5 1.2 1.8-1.8 1.2-5-1.5-6.2"
      fill="#F4C7AA"
      stroke="#7A4E3E"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    {/* Happy squinting eyes */}
    <path d="M29 41c2-3.2 6-3.2 8 0" stroke="#5A3629" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M47 41c2-3.2 6-3.2 8 0" stroke="#5A3629" strokeWidth="2.6" strokeLinecap="round" />
    {/* Rosy cheeks */}
    <ellipse cx="26.5" cy="47.5" rx="4.5" ry="2.8" fill="#FDA4AF" fillOpacity="0.65" />
    <ellipse cx="57.5" cy="47.5" rx="4.5" ry="2.8" fill="#FDA4AF" fillOpacity="0.65" />
    {/* Joyful open smile */}
    <path d="M35.5 50.5c2.2 5 10.8 5 13 0H35.5z" fill="#F472B6" stroke="#6E4032" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

/** Pastel butter-yellow padlock icon matching the Login Password field */
export const PastelPadlockIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <path
      d="M7.5 10.5V7.8C7.5 5.2 9.5 3.2 12 3.2C14.5 3.2 16.5 5.2 16.5 7.8V10.5"
      stroke="#4B5563"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <rect x="5" y="10" width="14" height="10.5" rx="3" fill="#FDE08D" stroke="#5C4B3B" strokeWidth="1.7" />
    <circle cx="12" cy="14.7" r="1.3" fill="#5C4B3B" />
    <path d="M12 16v2" stroke="#5C4B3B" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Baby-themed corner illustrations framing the Login card (bow, teddy bears, toy cars, stars, clouds) */
export const LoginCornerDecorations: React.FC = () => (
  <div className="pointer-events-none select-none" aria-hidden="true">
    {/* Top-left pastel sky-blue ribbon bow & twinkling stars */}
    <svg
      viewBox="0 0 96 72"
      className="absolute -top-4 -left-3 sm:-top-5 sm:-left-5 w-16 sm:w-20 z-20 drop-shadow-xs animate-baby-sway"
    >
      {/* Bow tails */}
      <path d="M40 34l-14 22 10 3 9-19z" fill="#9ED0F8" stroke="#5E7FA3" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M50 34l14 22-10 3-9-19z" fill="#9ED0F8" stroke="#5E7FA3" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Bow loops */}
      <path d="M42 29c-11-12-26-10-28 2-2 10 12 14 28 4z" fill="#BFE2FF" stroke="#5E7FA3" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M48 29c11-12 26-10 28 2 2 10-12 14-28 4z" fill="#BFE2FF" stroke="#5E7FA3" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="45" cy="31" r="6" fill="#A6D5FC" stroke="#5E7FA3" strokeWidth="1.8" />
    </svg>

    {/* Little yellow & pink stars near top-left header */}
    <svg viewBox="0 0 28 28" className="absolute top-1 left-16 sm:left-20 w-5 h-5 z-20 animate-baby-twinkle">
      <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.4" />
    </svg>
    <svg viewBox="0 0 24 24" className="absolute top-14 left-1.5 w-3.5 h-3.5 z-20 animate-baby-twinkle" style={{ animationDelay: '-2.2s' }}>
      <path d="M12 2l2.6 5.5 6 .9-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.2 6-.9z" fill="#FFC4D6" stroke="#B86B82" strokeWidth="1.3" />
    </svg>

    {/* Top-right floating blue-onesie teddy bear & stars */}
    <svg
      viewBox="0 0 88 92"
      className="absolute -top-4 -right-3 sm:-top-5 sm:-right-5 w-16 sm:w-20 z-20 drop-shadow-xs animate-baby-float-b"
      style={{ animationDelay: '-1.5s' }}
    >
      {/* Ears */}
      <circle cx="28" cy="24" r="6.5" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.8" />
      <circle cx="56" cy="24" r="6.5" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.8" />
      {/* Onesie body */}
      <ellipse cx="44" cy="58" rx="16" ry="18" transform="rotate(-18 44 58)" fill="#96C9F4" stroke="#537496" strokeWidth="1.8" />
      <circle cx="44" cy="58" r="5" fill="#E6F4FF" />
      {/* Arms & legs */}
      <ellipse cx="26" cy="54" rx="7" ry="4.5" transform="rotate(-30 26 54)" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.7" />
      <ellipse cx="60" cy="49" rx="7" ry="4.5" transform="rotate(20 60 49)" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.7" />
      <ellipse cx="38" cy="76" rx="6" ry="7.5" transform="rotate(-15 38 76)" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.7" />
      <ellipse cx="56" cy="72" rx="6" ry="7.5" transform="rotate(20 56 72)" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.7" />
      {/* Head */}
      <circle cx="42" cy="35" r="16" fill="#D59E70" stroke="#6E4B32" strokeWidth="1.8" />
      <ellipse cx="42" cy="39" rx="7.5" ry="5.5" fill="#F6DFC6" />
      <circle cx="36" cy="33" r="1.8" fill="#3D2818" />
      <circle cx="48" cy="33" r="1.8" fill="#3D2818" />
      <ellipse cx="42" cy="37.5" rx="2.5" ry="1.8" fill="#5B3922" />
      <path d="M39.5 40.5c1.5 1.3 3.5 1.3 5 0" stroke="#5B3922" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
    <svg viewBox="0 0 24 24" className="absolute top-2 right-16 sm:right-20 w-4 h-4 z-20 animate-baby-twinkle" style={{ animationDelay: '-1s' }}>
      <path d="M12 2l2.6 5.5 6 .9-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.2 6-.9z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.3" />
    </svg>

    {/* Header lower-left seated cute teddy bear + yellow star */}
    <svg
      viewBox="0 0 88 94"
      className="absolute top-[112px] sm:top-[116px] -left-4 sm:-left-6 w-14 sm:w-18 z-20 drop-shadow-xs animate-baby-float-a"
      style={{ animationDelay: '-3s' }}
    >
      <circle cx="28" cy="22" r="7" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <circle cx="58" cy="22" r="7" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <ellipse cx="43" cy="64" rx="18" ry="19" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <ellipse cx="43" cy="65" rx="10" ry="12" fill="#F8E2CA" />
      <ellipse cx="26" cy="76" rx="7.5" ry="6" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <ellipse cx="60" cy="76" rx="7.5" ry="6" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <circle cx="43" cy="36" r="18" fill="#D8A074" stroke="#6E4B32" strokeWidth="1.8" />
      <ellipse cx="43" cy="40" rx="8.5" ry="6.5" fill="#F8E2CA" />
      <circle cx="36" cy="33" r="2" fill="#3D2818" />
      <circle cx="50" cy="33" r="2" fill="#3D2818" />
      <circle cx="31.5" cy="38.5" r="2.5" fill="#FDA4AF" fillOpacity="0.65" />
      <circle cx="54.5" cy="38.5" r="2.5" fill="#FDA4AF" fillOpacity="0.65" />
      <ellipse cx="43" cy="38" rx="2.8" ry="2" fill="#5B3922" />
      <path d="M40 41.5c1.8 1.5 4.2 1.5 6 0" stroke="#5B3922" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
    <svg viewBox="0 0 28 28" className="absolute top-[156px] sm:top-[160px] left-11 sm:left-13 w-4.5 h-4.5 z-20 animate-baby-twinkle" style={{ animationDelay: '-2.8s' }}>
      <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.4" />
    </svg>

    {/* Header lower-right pastel toy cars (yellow & coral pink) */}
    <div className="absolute top-[134px] sm:top-[138px] -right-2 sm:-right-3 z-20 flex items-end gap-1">
      <svg viewBox="0 0 64 40" className="w-11 sm:w-13 drop-shadow-xs animate-baby-float-c" style={{ animationDelay: '-1.2s' }}>
        <path d="M12 24l6-12c2-3 5-5 10-5h12c5 0 8 2 10 5l6 12z" fill="#FFE38A" stroke="#6E5A3E" strokeWidth="2" strokeLinejoin="round" />
        <rect x="6" y="21" width="52" height="11" rx="5" fill="#FFD96B" stroke="#6E5A3E" strokeWidth="2" />
        <rect x="20" y="11" width="11" height="9" rx="2" fill="#E8F6FF" stroke="#6E5A3E" strokeWidth="1.5" />
        <rect x="34" y="11" width="11" height="9" rx="2" fill="#E8F6FF" stroke="#6E5A3E" strokeWidth="1.5" />
        <circle cx="18" cy="33" r="5.5" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
        <circle cx="18" cy="33" r="2" fill="#E2E8F0" />
        <circle cx="46" cy="33" r="5.5" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
        <circle cx="46" cy="33" r="2" fill="#E2E8F0" />
      </svg>
      <svg viewBox="0 0 68 44" className="w-12 sm:w-14 drop-shadow-xs animate-baby-float-b" style={{ animationDelay: '-3.6s' }}>
        <path d="M13 26l6-13c2-3.5 6-6 12-6h10c6 0 10 2.5 12 6l6 13z" fill="#FFB3BE" stroke="#6E4E55" strokeWidth="2" strokeLinejoin="round" />
        <rect x="6" y="23" width="56" height="12" rx="5.5" fill="#FFA0AE" stroke="#6E4E55" strokeWidth="2" />
        <rect x="21" y="12" width="12" height="9.5" rx="2.5" fill="#ECF7FF" stroke="#6E4E55" strokeWidth="1.5" />
        <rect x="36" y="12" width="12" height="9.5" rx="2.5" fill="#ECF7FF" stroke="#6E4E55" strokeWidth="1.5" />
        <circle cx="19" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
        <circle cx="19" cy="36" r="2.2" fill="#E2E8F0" />
        <circle cx="49" cy="36" r="6" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
        <circle cx="49" cy="36" r="2.2" fill="#E2E8F0" />
      </svg>
    </div>

    {/* Peeking yellow star along right edge of card */}
    <svg viewBox="0 0 32 32" className="absolute top-[52%] -right-3.5 w-7 h-7 z-20 animate-baby-twinkle" style={{ animationDelay: '-4s' }}>
      <path d="M16 3l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L16 21.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.6" />
    </svg>
  </div>
);

/** Subtle pastel flowers, leaves, and stitched baby button adorning the bottom of the Login card */
export const LoginFooterFlorals: React.FC = () => (
  <div className="flex items-center justify-between gap-2 pt-2 select-none pointer-events-none" aria-hidden="true">
    {/* Left lavender-pink floral sprig */}
    <svg viewBox="0 0 56 32" className="w-12 h-7 shrink-0">
      <path d="M8 26c6-6 14-8 24-6" stroke="#85A98E" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="12" cy="14" rx="4" ry="7" transform="rotate(-30 12 14)" fill="#C5E0C9" stroke="#6D8C74" strokeWidth="1.2" />
      <ellipse cx="32" cy="24" rx="6" ry="3.2" transform="rotate(-15 32 24)" fill="#C5E0C9" stroke="#6D8C74" strokeWidth="1.2" />
      <circle cx="22" cy="18" r="4" fill="#D9C7F7" stroke="#8773AD" strokeWidth="1.2" />
      <circle cx="17" cy="22" r="3.5" fill="#D9C7F7" stroke="#8773AD" strokeWidth="1.2" />
      <circle cx="26" cy="23" r="3.5" fill="#D9C7F7" stroke="#8773AD" strokeWidth="1.2" />
      <circle cx="21.5" cy="21" r="2.8" fill="#FFE082" stroke="#B8872E" strokeWidth="1" />
    </svg>

    {/* Center two pastel coral flowers + stitched baby-blue button */}
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 28 28" className="w-6 h-6">
        <circle cx="14" cy="7" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="20" cy="12" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="18" cy="19" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="10" cy="19" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="8" cy="12" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="14" cy="14" r="3.5" fill="#FFE082" stroke="#B8872E" strokeWidth="1.1" />
      </svg>
      <svg viewBox="0 0 32 32" className="w-7 h-7">
        <circle cx="16" cy="16" r="13" fill="#B5DCF9" stroke="#6288AD" strokeWidth="1.6" />
        <circle cx="16" cy="16" r="9.5" fill="#CBE7FC" stroke="#7EA4C9" strokeWidth="1.2" />
        <circle cx="13.5" cy="13.5" r="1.4" fill="#4A6B8C" />
        <circle cx="18.5" cy="13.5" r="1.4" fill="#4A6B8C" />
        <circle cx="13.5" cy="18.5" r="1.4" fill="#4A6B8C" />
        <circle cx="18.5" cy="18.5" r="1.4" fill="#4A6B8C" />
      </svg>
      <svg viewBox="0 0 28 28" className="w-6 h-6">
        <circle cx="14" cy="7" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="20" cy="12" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="18" cy="19" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="10" cy="19" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="8" cy="12" r="4" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.2" />
        <circle cx="14" cy="14" r="3.5" fill="#FFE082" stroke="#B8872E" strokeWidth="1.1" />
      </svg>
    </div>

    {/* Right peach-pink floral sprig */}
    <svg viewBox="0 0 56 32" className="w-12 h-7 shrink-0">
      <path d="M48 26c-6-6-14-8-24-6" stroke="#85A98E" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="44" cy="14" rx="4" ry="7" transform="rotate(30 44 14)" fill="#C5E0C9" stroke="#6D8C74" strokeWidth="1.2" />
      <ellipse cx="24" cy="24" rx="6" ry="3.2" transform="rotate(15 24 24)" fill="#C5E0C9" stroke="#6D8C74" strokeWidth="1.2" />
      <circle cx="34" cy="18" r="4" fill="#FFB8C6" stroke="#AD6875" strokeWidth="1.2" />
      <circle cx="39" cy="22" r="3.5" fill="#FFB8C6" stroke="#AD6875" strokeWidth="1.2" />
      <circle cx="30" cy="23" r="3.5" fill="#FFB8C6" stroke="#AD6875" strokeWidth="1.2" />
      <circle cx="34.5" cy="21" r="2.8" fill="#FFE082" stroke="#B8872E" strokeWidth="1" />
    </svg>
  </div>
);

/** Playful child-friendly corner illustrations framing Catalog & Product cards */
export const CatalogCardDecorations: React.FC<{ variant?: number }> = ({ variant = 0 }) => {
  const mode = Math.abs(variant) % 4;

  if (mode === 0) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        {/* Top-right pastel balloon */}
        <svg viewBox="0 0 46 56" className="absolute -top-3.5 right-3 w-8 h-10 z-20 animate-baby-float-b">
          <ellipse cx="23" cy="20" rx="14" ry="17" fill="#A5D8FF" stroke="#5E85AA" strokeWidth="1.8" />
          <path d="M23 37c-2 5 2 10-1 16" stroke="#7A94AE" strokeWidth="1.4" strokeLinecap="round" />
        </svg>

        {/* Left peeking cute teddy bear + yellow & blue stars */}
        <svg
          viewBox="0 0 84 90"
          className="absolute top-[52%] -left-4 w-13 sm:w-15 z-20 drop-shadow-xs animate-baby-float-a"
        >
          <circle cx="27" cy="22" r="7" fill="#D59A6A" stroke="#6E4A30" strokeWidth="1.8" />
          <circle cx="57" cy="22" r="7" fill="#D59A6A" stroke="#6E4A30" strokeWidth="1.8" />
          <ellipse cx="42" cy="62" rx="17" ry="18" fill="#D59A6A" stroke="#6E4A30" strokeWidth="1.8" />
          <ellipse cx="42" cy="63" rx="9.5" ry="11" fill="#F6DEC5" />
          <circle cx="42" cy="36" r="17" fill="#D59A6A" stroke="#6E4A30" strokeWidth="1.8" />
          <ellipse cx="42" cy="40" rx="8" ry="6" fill="#F6DEC5" />
          <circle cx="36" cy="33" r="2" fill="#3D2818" />
          <circle cx="48" cy="33" r="2" fill="#3D2818" />
          <ellipse cx="42" cy="38" rx="2.6" ry="1.8" fill="#5B3922" />
          <path d="M39 41.2c1.6 1.4 4.4 1.4 6 0" stroke="#5B3922" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <svg viewBox="0 0 28 28" className="absolute top-[41%] -left-1.5 w-6 h-6 z-20 animate-baby-twinkle">
          <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.4" />
        </svg>
        <svg viewBox="0 0 22 22" className="absolute top-[52%] left-9 w-4 h-4 z-20 animate-baby-twinkle" style={{ animationDelay: '-2.2s' }}>
          <path d="M11 2l2.4 5 5.6.8-4 4 1 5.5-5-2.7-5 2.7 1-5.5-4-4 5.6-.8z" fill="#B5E0FA" stroke="#5E85AA" strokeWidth="1.3" />
        </svg>

        {/* Right peeking cute smiling cartoon milk bottle + stars */}
        <svg
          viewBox="0 0 74 96"
          className="absolute top-[52%] -right-3 w-12 sm:w-14 z-20 drop-shadow-xs animate-baby-sway"
          style={{ animationDelay: '-1.5s' }}
        >
          <path d="M31 15c0-5 3-8 6-8s6 3 6 8v6H31v-6z" fill="#FFD978" stroke="#856537" strokeWidth="1.8" />
          <rect x="24" y="21" width="26" height="9" rx="4" fill="#9ED3FF" stroke="#5C7D9E" strokeWidth="1.8" />
          <rect x="19" y="30" width="36" height="54" rx="12" fill="#FFFDF9" stroke="#6E86A3" strokeWidth="2" />
          <path d="M21 50c5-3 11 3 16 0s11-3 16 0v22c0 5-4 9-9 9H30c-5 0-9-4-9-9V50z" fill="#E8F4FF" />
          <circle cx="31" cy="54" r="1.9" fill="#475569" />
          <circle cx="43" cy="54" r="1.9" fill="#475569" />
          <circle cx="27.5" cy="58" r="2.2" fill="#FDA4AF" fillOpacity="0.65" />
          <circle cx="46.5" cy="58" r="2.2" fill="#FDA4AF" fillOpacity="0.65" />
          <path d="M34 59c1.5 1.8 4.5 1.8 6 0" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <svg viewBox="0 0 28 28" className="absolute top-[41%] -right-1.5 w-6 h-6 z-20 animate-baby-twinkle" style={{ animationDelay: '-1.2s' }}>
          <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.4" />
        </svg>
      </div>
    );
  }

  if (mode === 1) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        {/* Top-right pastel stitched buttons */}
        <svg viewBox="0 0 44 44" className="absolute -top-2 -right-2 w-10 h-10 z-20 drop-shadow-xs">
          <circle cx="22" cy="22" r="16" fill="#FFB8C6" stroke="#9E5E6C" strokeWidth="1.8" />
          <circle cx="22" cy="22" r="11.5" fill="#FFC9D4" stroke="#B87684" strokeWidth="1.2" />
          <circle cx="19" cy="19" r="1.6" fill="#7A4853" />
          <circle cx="25" cy="19" r="1.6" fill="#7A4853" />
          <circle cx="19" cy="25" r="1.6" fill="#7A4853" />
          <circle cx="25" cy="25" r="1.6" fill="#7A4853" />
        </svg>
        <svg viewBox="0 0 32 32" className="absolute top-9 -right-1 w-7 h-7 z-20 drop-shadow-xs">
          <circle cx="16" cy="16" r="12" fill="#A8D6FA" stroke="#5E82A6" strokeWidth="1.6" />
          <circle cx="13.5" cy="13.5" r="1.3" fill="#4A6885" />
          <circle cx="18.5" cy="13.5" r="1.3" fill="#4A6885" />
          <circle cx="13.5" cy="18.5" r="1.3" fill="#4A6885" />
          <circle cx="18.5" cy="18.5" r="1.3" fill="#4A6885" />
        </svg>

        {/* Left & right soft leafy sprigs */}
        <svg viewBox="0 0 42 54" className="absolute top-[22%] -left-2 w-7 h-9 z-20">
          <path d="M12 46c2-15 8-28 18-38" stroke="#7A9E83" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="12" cy="26" rx="5" ry="9" transform="rotate(-24 12 26)" fill="#C5E2CA" stroke="#6B8C72" strokeWidth="1.3" />
          <ellipse cx="22" cy="16" rx="4.5" ry="8" transform="rotate(18 22 16)" fill="#C5E2CA" stroke="#6B8C72" strokeWidth="1.3" />
        </svg>
        <svg viewBox="0 0 42 54" className="absolute bottom-[16%] -right-2 w-7 h-9 z-20">
          <path d="M30 46c-2-15-8-28-18-38" stroke="#7A9E83" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="30" cy="26" rx="5" ry="9" transform="rotate(24 30 26)" fill="#C5E2CA" stroke="#6B8C72" strokeWidth="1.3" />
          <ellipse cx="20" cy="16" rx="4.5" ry="8" transform="rotate(-18 20 16)" fill="#C5E2CA" stroke="#6B8C72" strokeWidth="1.3" />
        </svg>

        {/* Bottom-left cute little rattle & star */}
        <svg viewBox="0 0 56 64" className="absolute -bottom-3 -left-2 w-10 h-11 z-20 animate-baby-sway">
          <circle cx="30" cy="22" r="14" fill="#BFE4FB" stroke="#5E80A3" strokeWidth="1.8" />
          <circle cx="30" cy="22" r="8" fill="#FFD1DC" stroke="#5E80A3" strokeWidth="1.4" />
          <rect x="26" y="35" width="8" height="20" rx="4" fill="#FFE394" stroke="#8C6E45" strokeWidth="1.6" />
        </svg>
      </div>
    );
  }

  if (mode === 2) {
    return (
      <div className="pointer-events-none select-none" aria-hidden="true">
        {/* Top-left fluffy cloud */}
        <svg viewBox="0 0 90 48" className="absolute -top-3 left-4 w-16 h-9 z-20 animate-baby-cloud">
          <path
            d="M16 40h54c9 0 16-6 16-14 0-7-6-13-14-14-3-7-10-11-19-11-9 0-16 5-19 11-2-.8-4-1.2-6-1.2-8 0-15 6-15 13 0 .8.1 1.6.3 2.4C7 29 3 33.5 3 38.5c0 .9 6 1.5 13 1.5z"
            fill="#FFFFFF"
            stroke="#B7DDFB"
            strokeWidth="1.8"
          />
        </svg>

        {/* Top-right pastel hot air balloon */}
        <svg viewBox="0 0 70 84" className="absolute -top-3.5 -right-2 w-12 h-14 z-20 drop-shadow-xs animate-baby-float-b">
          <path d="M12 34c0-15 10-25 23-25s23 10 23 25c0 10-8 20-15 24H27C20 54 12 44 12 34z" fill="#FFE0A3" stroke="#7A6558" strokeWidth="1.8" />
          <path d="M35 9c8 5 12 14 12 25 0 9-4 17-9 24h5c7-4 15-14 15-24 0-15-10-25-23-25z" fill="#B9E3C6" stroke="#7A6558" strokeWidth="1.5" />
          <path d="M35 9c-8 5-12 14-12 25 0 9 4 17 9 24h-5C20 54 12 44 12 34 12 19 22 9 35 9z" fill="#FFB5C5" stroke="#7A6558" strokeWidth="1.5" />
          <rect x="28" y="65" width="14" height="10" rx="3" fill="#D9A97E" stroke="#7A5A42" strokeWidth="1.6" />
        </svg>

        {/* Bottom-right cute pastel star */}
        <svg viewBox="0 0 28 28" className="absolute bottom-14 -right-2 w-6 h-6 z-20 animate-baby-twinkle">
          <path d="M14 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.4" />
        </svg>
      </div>
    );
  }

  return (
    <div className="pointer-events-none select-none" aria-hidden="true">
      {/* Top-left smiling star */}
      <svg viewBox="0 0 40 40" className="absolute -top-3 left-3 w-8 h-8 z-20 animate-baby-twinkle">
        <path d="M20 4l4.5 9.1 10 1.5-7.2 7.1 1.7 10-9-4.7-9 4.7 1.7-10-7.2-7.1 10-1.5z" fill="#FFE082" stroke="#B6842C" strokeWidth="1.6" />
      </svg>

      {/* Bottom-left pastel flower */}
      <svg viewBox="0 0 32 32" className="absolute bottom-14 -left-2 w-7 h-7 z-20">
        <circle cx="16" cy="8" r="4.5" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.3" />
        <circle cx="23" cy="13" r="4.5" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.3" />
        <circle cx="20" cy="21" r="4.5" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.3" />
        <circle cx="12" cy="21" r="4.5" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.3" />
        <circle cx="9" cy="13" r="4.5" fill="#FFB5C2" stroke="#AD6875" strokeWidth="1.3" />
        <circle cx="16" cy="15.5" r="3.8" fill="#FFE082" stroke="#B8872E" strokeWidth="1.1" />
      </svg>

      {/* Right peeking little pastel toy car */}
      <svg viewBox="0 0 64 40" className="absolute top-[52%] -right-3 w-12 h-8 z-20 drop-shadow-xs animate-baby-float-c">
        <path d="M12 24l6-12c2-3 5-5 10-5h12c5 0 8 2 10 5l6 12z" fill="#FFB8C4" stroke="#75535B" strokeWidth="2" strokeLinejoin="round" />
        <rect x="6" y="21" width="52" height="11" rx="5" fill="#FFA6B5" stroke="#75535B" strokeWidth="2" />
        <rect x="20" y="11" width="11" height="9" rx="2" fill="#ECF7FF" stroke="#75535B" strokeWidth="1.5" />
        <rect x="34" y="11" width="11" height="9" rx="2" fill="#ECF7FF" stroke="#75535B" strokeWidth="1.5" />
        <circle cx="18" cy="33" r="5.5" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
        <circle cx="46" cy="33" r="5.5" fill="#64748B" stroke="#334155" strokeWidth="1.6" />
      </svg>
    </div>
  );
};

/** Pastel star-and-key icon matching the Trial Account button mockup */
export const PastelSparkleKeyIcon: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    {/* Small twinkling gold star */}
    <path
      d="M7.5 4.5l1.1 2.4 2.6.4-1.9 1.8.5 2.6-2.3-1.2-2.3 1.2.5-2.6-1.9-1.8 2.6-.4z"
      fill="#FFE074"
      stroke="#3B4254"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Key head */}
    <circle cx="18" cy="11.5" r="4.5" fill="#E3EDFF" stroke="#2D3648" strokeWidth="1.7" />
    <circle cx="18.6" cy="11" r="1.3" fill="#2D3648" />
    {/* Key shaft & teeth */}
    <path
      d="M14.7 14.8l-6.2 6.2c-.5.5-.5 1.3 0 1.8.5.5 1.3.5 1.8 0l1.1-1.1 1.4 1.3 1.6-1.5-1.4-1.3 1-1 1.1 1.1 1.4-1.4-1.1-1.1 1.2-1.2"
      stroke="#2D3648"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Tiny sparkle dots */}
    <circle cx="12.5" cy="5" r="0.9" fill="#3B4254" />
    <circle cx="23.5" cy="6.5" r="0.9" fill="#3B4254" />
  </svg>
);



