import React, { useEffect, useState } from 'react';
import { CATEGORY_MAP } from '../constants/categories';
import type { CategorySlug } from '../types';

interface ProductVisualProps {
  categorySlug: CategorySlug;
  photoUrl?: string;
  alt: string;
  className?: string;
  fit?: 'cover' | 'contain';
}

function CategoryIllustrationSVG({ categorySlug }: { categorySlug: CategorySlug }) {
  if (categorySlug === 'dot-bayi') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="w-24 h-24 text-sky-700"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="52" fill="#E8F3FC" />
        <path
          d="M60 22C52 22 48 31 48 40C48 47 43 52 38 56H82C77 52 72 47 72 40C72 31 68 22 60 22Z"
          fill="#FFFFFF"
          stroke="#1D63DC"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect
          x="32"
          y="56"
          width="56"
          height="14"
          rx="7"
          fill="#CFE5FA"
          stroke="#1D63DC"
          strokeWidth="3"
        />
        <path
          d="M42 70H78L75 88C74.2 92.6 70.2 96 65.5 96H54.5C49.8 96 45.8 92.6 45 88L42 70Z"
          fill="#FFFFFF"
          stroke="#1D63DC"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <line x1="56" y1="34" x2="56" y2="44" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (categorySlug === 'perlengkapan-ibu-bayi') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="w-24 h-24 text-sky-700"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="52" fill="#EBF4FB" />
        <path
          d="M42 36L56 46V62H64V46L78 36V28H42V36Z"
          fill="#CFE5FA"
          stroke="#1D63DC"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect
          x="44"
          y="62"
          width="32"
          height="34"
          rx="8"
          fill="#FFFFFF"
          stroke="#1D63DC"
          strokeWidth="3"
        />
        <path d="M52 74H68M52 82H62" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="60" cy="48" r="3" fill="#1D63DC" />
      </svg>
    );
  }

  if (categorySlug === 'perlengkapan-jalan-bayi') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="w-24 h-24 text-sky-700"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="52" fill="#E9F5FF" />
        <path
          d="M28 36h10l9 32h39l7-20H50"
          stroke="#1D63DC"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M52 48V29c11 0 21 7 24 19H52z"
          fill="#CFE5FA"
          stroke="#1D63DC"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M47 68h39l-3.5 11H50.5L47 68z"
          fill="#FFFFFF"
          stroke="#1D63DC"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="52" cy="87" r="7" fill="#FFFFFF" stroke="#1D63DC" strokeWidth="3.2" />
        <circle cx="80" cy="87" r="7" fill="#FFFFFF" stroke="#1D63DC" strokeWidth="3.2" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-24 h-24 text-sky-700"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="52" fill="#EBF4FB" />
      <rect
        x="38"
        y="30"
        width="44"
        height="62"
        rx="10"
        fill="#FFFFFF"
        stroke="#1D63DC"
        strokeWidth="3"
      />
      <rect x="46" y="22" width="28" height="10" rx="4" fill="#CFE5FA" stroke="#1D63DC" strokeWidth="3" />
      <path d="M50 56H70M50 66H64" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  categorySlug,
  photoUrl,
  alt,
  className = '',
  fit = 'cover',
}) => {
  const [imgError, setImgError] = useState(false);
  const categoryImage = CATEGORY_MAP[categorySlug]?.imageUrl;
  const resolvedUrl = photoUrl?.trim() || categoryImage || '';

  useEffect(() => {
    setImgError(false);
  }, [resolvedUrl]);

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center ${
          fit === 'contain' ? 'bg-white p-1.5 sm:p-2' : 'bg-[#F0F9FF]'
        } ${className}`}
      >
        <img
          src={resolvedUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#F0F9FF] via-[#F0FDF4] to-[#FFFBEB] flex flex-col items-center justify-center p-4 ${className}`}
    >
      <CategoryIllustrationSVG categorySlug={categorySlug} />
    </div>
  );
};
