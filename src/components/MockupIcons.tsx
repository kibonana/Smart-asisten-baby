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
