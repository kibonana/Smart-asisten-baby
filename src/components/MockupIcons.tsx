import React from 'react';
import {
  Award,
  Crown,
  Droplets,
  Gem,
  HeartHandshake,
  Layers,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  Utensils,
  Zap,
} from 'lucide-react';
import type { CategorySlug, PriceTier } from '../types';

/** Official Duluin geometric emblem — crisp burgundy shopping bag + warm golden upward priority arrow */
export const DuluinLogoMark: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    shapeRendering="geometricPrecision"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="duluinBagGrad" x1="12" y1="16" x2="52" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#B3242E" />
        <stop offset="52%" stopColor="#9E1B24" />
        <stop offset="100%" stopColor="#7F151C" />
      </linearGradient>
      <linearGradient id="duluinArrowGrad" x1="11" y1="50" x2="48" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#D97706" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#FDE047" />
      </linearGradient>
    </defs>
    {/* Bag Handle */}
    <path
      d="M23 20v-4a9 9 0 0 1 18 0v4"
      stroke="#7F151C"
      strokeWidth="4"
      strokeLinecap="round"
    />
    {/* Bag Body */}
    <path
      d="M14 20h36l3 32.5A5.5 5.5 0 0 1 47.5 58H16.5a5.5 5.5 0 0 1-5.5-5.5L14 20Z"
      fill="url(#duluinBagGrad)"
      stroke="#7F151C"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Bag Rivets */}
    <circle cx="23" cy="24.5" r="2.1" fill="#FCFBF9" fillOpacity="0.94" />
    <circle cx="41" cy="24.5" r="2.1" fill="#FCFBF9" fillOpacity="0.94" />
    {/* Golden Sweeping Upward Priority Arrow */}
    <path
      d="M11 47.2C20 51.4 33.2 46.2 41 33.4L46.4 35.8L47.4 23.6L35.2 28L39.6 30.8C32.6 41 21.4 45.8 11 47.2Z"
      fill="url(#duluinArrowGrad)"
      stroke="#FCFBF9"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

export const PastelBagHeartIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <ShoppingBag className={`${className} text-sky-600`} aria-hidden="true" />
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
    case 'kebutuhan-harian':
    case 'sembako':
      return <ShoppingBag className={`${className} text-sky-600`} />;
    case 'minuman':
    case 'makanan-ringan':
      return <Utensils className={`${className} text-amber-600`} />;
    case 'perawatan-diri':
    case 'kesehatan':
      return <HeartHandshake className={`${className} text-teal-600`} />;
    case 'perlengkapan-rumah':
      return <Layers className={`${className} text-indigo-600`} />;
    case 'promo-spesial':
      return <Zap className={`${className} text-rose-500`} />;
    case 'umum':
    default:
      return <Package className={`${className} text-sky-600`} />;
  }
};

export const PriorityIcon: React.FC<{ id: string; className?: string }> = ({
  id,
  className = 'w-5 h-5',
}) => {
  switch (id) {
    case 'harga-hemat':
      return <Tag className={`${className} text-amber-600`} />;
    case 'kualitas-terbaik':
      return <Award className={`${className} text-sky-600`} />;
    case 'siap-ambil':
      return <ShieldCheck className={`${className} text-indigo-600`} />;
    case 'mudah-dicari':
      return <Store className={`${className} text-cyan-600`} />;
    case 'ukuran-ekonomis':
      return <Droplets className={`${className} text-emerald-600`} />;
    default:
      return <Sparkles className={`${className} text-sky-600`} />;
  }
};
