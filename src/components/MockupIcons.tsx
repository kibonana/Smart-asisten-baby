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
    {/* Cute hair curl */}
    <path
      d="M32 14C29.5 14 27.5 16 28 18.5C28.5 20.5 31 21 32.5 20C34 19 34 17 33 16"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    {/* Baby face circle */}
    <circle cx="32" cy="34" r="15" stroke="#FFFFFF" strokeWidth="3" fill="#EFF6FF" fillOpacity="0.18" />
    {/* Ears */}
    <circle cx="16.5" cy="34" r="2.8" fill="#FFFFFF" />
    <circle cx="47.5" cy="34" r="2.8" fill="#FFFFFF" />
    {/* Smiling eyes */}
    <circle cx="26.5" cy="32" r="2.1" fill="#FFFFFF" />
    <circle cx="37.5" cy="32" r="2.1" fill="#FFFFFF" />
    {/* Rosy cheeks */}
    <circle cx="23.5" cy="36.5" r="2" fill="#93C5FD" fillOpacity="0.7" />
    <circle cx="40.5" cy="36.5" r="2" fill="#93C5FD" fillOpacity="0.7" />
    {/* Happy smile */}
    <path
      d="M26.5 38.5C28 41.2 36 41.2 37.5 38.5"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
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
