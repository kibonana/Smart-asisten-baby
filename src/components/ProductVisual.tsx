import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { CATEGORY_MAP } from '../constants/categories';
import type { CategorySlug } from '../types';

interface ProductVisualProps {
  categorySlug: CategorySlug;
  photoUrl?: string;
  alt: string;
  className?: string;
  fit?: 'cover' | 'contain';
}

function GenericRetailProductSVG() {
  return (
    <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shadow-xs">
      <Package className="w-8 h-8" strokeWidth={1.9} />
    </div>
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
      className={`relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex flex-col items-center justify-center p-4 ${className}`}
    >
      <GenericRetailProductSVG />
    </div>
  );
};
