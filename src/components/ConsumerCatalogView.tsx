import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Home,
  Info,
  PackageCheck,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, formatRupiah } from '../constants/categories';
import { dataRepository, extractBrandsFromProducts } from '../services/dataRepository';
import { STORE_SYNC_WINDOW_EVENT, type StoreSyncEvent } from '../utils/storeSync';
import type {
  CategorySlug,
  PriceTier,
  ProductRecord,
  ProductReviewRecord,
  StoreCategoryRecord,
  StorePublicInfo,
} from '../types';
import { CategoryIconBadge, CatalogCardDecorations, TierBadgeIcon } from './MockupIcons';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

interface ConsumerCatalogViewProps {
  store: StorePublicInfo;
  sessionId: string;
  isBarcodeConsumerMode?: boolean;
  isTrialMode?: boolean;
  initialIntent?: 'compare' | 'recommend' | 'info' | null;
  onClearIntent?: () => void;
  selectedProducts: ProductRecord[];
  cartCount: number;
  onToggleSelectProduct: (product: ProductRecord) => void;
  onResetSelection: () => void;
  onStartAIComparison: () => void;
  onBuyProduct: (product: ProductRecord) => void;
  onOpenCheckout: () => void;
  onOpenRating: () => void;
  onBackHome: () => void;
}

const TIER_META: Record<
  PriceTier,
  {
    title: string;
    shortLabel: string;
    subtitle: string;
    headerBg: string;
    border: string;
    accentText: string;
  }
> = {
  GOLD: {
    title: 'Gold · Paling Ekonomis',
    shortLabel: 'Gold (Paling Murah)',
    subtitle: 'Kelompok harga ekonomis dibanding kompetitor di kategori ini',
    headerBg: 'bg-gradient-to-r from-amber-100 via-amber-50 to-white',
    border: 'border-amber-200',
    accentText: 'text-amber-950',
  },
  PLATINUM: {
    title: 'Platinum · Kelas Menengah',
    shortLabel: 'Platinum (Menengah)',
    subtitle: 'Kelompok harga menengah dibanding kompetitor di kategori ini',
    headerBg: 'bg-gradient-to-r from-sky-100 via-sky-50 to-white',
    border: 'border-sky-200',
    accentText: 'text-[#0F4C81]',
  },
  PREMIUM: {
    title: 'Premium · Kelas Tinggi / Terlengkap',
    shortLabel: 'Premium (Tertinggi)',
    subtitle: 'Kelompok harga tertinggi dibanding kompetitor di kategori ini',
    headerBg: 'bg-gradient-to-r from-violet-100 via-purple-50 to-white',
    border: 'border-violet-200',
    accentText: 'text-violet-950',
  },
};

function formatDiscountSummary(product: ProductRecord): string | null {
  if (!product.originalPrice || product.originalPrice <= product.storePrice) {
    return null;
  }
  const savings = product.originalPrice - product.storePrice;
  if (product.discountType === 'percent' && product.discountValue && product.discountValue > 0) {
    return `Diskon ${Math.round(product.discountValue)}%`;
  }
  return `Hemat ${formatRupiah(savings)}`;
}

const PASTEL_CARD_THEMES = [
  {
    border: 'border-[#A9D5FB] hover:border-[#69AEF5]',
    shadow: 'shadow-[0_14px_34px_rgba(115,170,225,0.18)]',
    badgeBorder: 'border-[#BFE0FA]',
  },
  {
    border: 'border-[#F5D692] hover:border-[#E5B85B]',
    shadow: 'shadow-[0_14px_34px_rgba(225,180,95,0.18)]',
    badgeBorder: 'border-[#F5DC93]',
  },
  {
    border: 'border-[#F6C1D4] hover:border-[#E58FAD]',
    shadow: 'shadow-[0_14px_34px_rgba(225,140,175,0.17)]',
    badgeBorder: 'border-[#F7C5D6]',
  },
  {
    border: 'border-[#B5E5CF] hover:border-[#74CCA4]',
    shadow: 'shadow-[0_14px_34px_rgba(110,195,155,0.17)]',
    badgeBorder: 'border-[#B8E6D2]',
  },
];

interface RotatingCategoryVisualProps {
  categorySlug: CategorySlug;
  fallbackUrl: string;
  photos: string[];
  alt: string;
}

const RotatingCategoryVisual: React.FC<RotatingCategoryVisualProps> = ({
  categorySlug,
  fallbackUrl,
  photos,
  alt,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % photos.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [photos]);

  if (photos.length === 0) {
    return (
      <ProductVisual
        categorySlug={categorySlug}
        photoUrl={fallbackUrl}
        alt={alt}
        className="w-full h-full"
      />
    );
  }

  if (photos.length === 1) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#F4F8FD]">
        <img
          src={photos[0]}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#F4F8FD]">
      {photos.map((photoUrl, idx) => {
        const isActive = idx === activeIndex % photos.length;
        return (
          <img
            key={`${categorySlug}-slide-${idx}`}
            src={photoUrl}
            alt={isActive ? alt : ''}
            aria-hidden={!isActive}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-700 ease-out will-change-transform ${
              isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'
            }`}
          />
        );
      })}
    </div>
  );
};

export const ConsumerCatalogView: React.FC<ConsumerCatalogViewProps> = ({
  store,
  sessionId,
  isBarcodeConsumerMode = false,
  isTrialMode = false,
  initialIntent = null,
  onClearIntent,
  selectedProducts,
  cartCount,
  onToggleSelectProduct,
  onResetSelection,
  onStartAIComparison,
  onBuyProduct,
  onOpenCheckout,
  onOpenRating,
  onBackHome,
}) => {
  const trialBadgeEnabled = Boolean(isTrialMode || store.isTrial);
  const [activeCategory, setActiveCategory] = useState<CategorySlug | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<StoreCategoryRecord[]>([]);
  const [categoryPhotosMap, setCategoryPhotosMap] = useState<Map<CategorySlug, string[]>>(
    () => new Map()
  );
  const [showcaseLoading, setShowcaseLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [detailProduct, setDetailProduct] = useState<ProductRecord | null>(null);
  const [tierFilter, setTierFilter] = useState<'ALL' | PriceTier>('ALL');

  // Product reviews bound strictly to store_id + product_id (zero AI calls)
  const [productReviews, setProductReviews] = useState<ProductReviewRecord[]>([]);
  const [reviewSummary, setReviewSummary] = useState<{
    averageRating: number;
    totalReviews: number;
  }>({ averageRating: 0, totalReviews: 0 });
  const [reviewRating, setReviewRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');
  const [syncNonce, setSyncNonce] = useState(0);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.storeId !== store.id) return;
      if (detail.topic === 'products') {
        setSyncNonce((n) => n + 1);
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
    return () => window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onSync);
  }, [store.id]);

  const selectedIds = new Set(selectedProducts.map((p) => p.id));

  // Load consumer-visible categories (strictly categories with active product & stock > 0 on store_id)
  useEffect(() => {
    let cancelled = false;
    const loadCatalogShowcase = async () => {
      setShowcaseLoading(true);
      try {
        const catalogPayload = await dataRepository.listCategoriesForConsumer(store.id, {
          preferServer: true,
        });
        if (!cancelled) {
          setVisibleCategories(catalogPayload.categories);
          setCategoryPhotosMap(catalogPayload.photosMap);
        }
      } catch {
        if (!cancelled) {
          setVisibleCategories([]);
        }
      } finally {
        if (!cancelled) {
          setShowcaseLoading(false);
        }
      }
    };

    if (!activeCategory && !activeSearchQuery) {
      loadCatalogShowcase();
    }
    return () => {
      cancelled = true;
    };
  }, [store.id, isBarcodeConsumerMode, activeCategory, activeSearchQuery, syncNonce]);

  // Load reviews for the opened product detail modal purely from dataRepository
  useEffect(() => {
    if (!detailProduct) {
      setProductReviews([]);
      setReviewSummary({ averageRating: 0, totalReviews: 0 });
      setReviewNotice('');
      return;
    }
    let cancelled = false;
    const loadReviews = async () => {
      const [reviews, summary] = await Promise.all([
        dataRepository.listProductReviews(store.id, detailProduct.id),
        dataRepository.getProductReviewSummary(store.id, detailProduct.id),
      ]);
      if (!cancelled) {
        setProductReviews(reviews);
        setReviewSummary({
          averageRating: summary.averageRating,
          totalReviews: summary.totalReviews,
        });
      }
    };
    loadReviews();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [store.id, detailProduct]);

  useEffect(() => {
    if (!activeCategory && !activeSearchQuery) {
      setProducts([]);
      return;
    }

    let cancelled = false;
    const loadProducts = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        if (activeSearchQuery) {
          const results = await dataRepository.searchProducts(store.id, activeSearchQuery, {
            preferServer: true,
            sessionId,
          });
          if (!cancelled) {
            setProducts(results);
          }
        } else if (activeCategory) {
          const list = await dataRepository.listProductsByCategory(store.id, activeCategory, {
            preferServer: true,
            sessionId,
          });
          if (!cancelled) {
            setProducts(list);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Gagal memuat produk dari penyimpanan perangkat.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [store.id, activeCategory, activeSearchQuery, sessionId, isBarcodeConsumerMode, syncNonce]);

  const handleSelectCategory = (slug: CategorySlug) => {
    setActiveSearchQuery('');
    setSearchInput('');
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveCategory(slug);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setTierFilter('ALL');
    setActiveSearchQuery(q);
  };

  const handleOpenDetail = (product: ProductRecord) => {
    setReviewAuthor('');
    setReviewComment('');
    setReviewRating(5);
    setReviewNotice('');
    setDetailProduct(product);
    if (sessionId) {
      dataRepository.logActivity(store.id, sessionId, 'product_view', product.id, {}).catch(() => {});
    }
  };

  const handleSubmitProductReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProduct || reviewSubmitting) return;
    setReviewSubmitting(true);
    setReviewNotice('');
    try {
      await dataRepository.submitProductReview({
        store_id: store.id,
        product_id: detailProduct.id,
        session_id: sessionId,
        rating: reviewRating,
        customer_name: reviewAuthor,
        comment: reviewComment,
      });
      const [reviews, summary] = await Promise.all([
        dataRepository.listProductReviews(store.id, detailProduct.id),
        dataRepository.getProductReviewSummary(store.id, detailProduct.id),
      ]);
      setProductReviews(reviews);
      setReviewSummary({
        averageRating: summary.averageRating,
        totalReviews: summary.totalReviews,
      });
      setReviewComment('');
      setReviewNotice('Ulasan Anda berhasil disimpan untuk produk ini.');
    } catch (err: any) {
      setReviewNotice(err?.message || 'Gagal menyimpan ulasan produk.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleBackToCategories = () => {
    setActiveCategory(null);
    setSelectedBrand('ALL');
    setActiveSearchQuery('');
    setSearchInput('');
    setTierFilter('ALL');
  };

  const brandsInCategory = useMemo(() => extractBrandsFromProducts(products), [products]);

  const filteredCategoryProducts = useMemo(() => {
    if (selectedBrand === 'ALL') return products;
    const target = selectedBrand.toLowerCase();
    return products.filter(
      (p) => ((p.brand || '').trim() || 'Lainnya').toLowerCase() === target
    );
  }, [products, selectedBrand]);

  const renderProductCard = (product: ProductRecord, cardIdx = 0) => {
    const isSelected = selectedIds.has(product.id);
    const maxReached = !isSelected && selectedProducts.length >= 3;
    const outOfStock = product.stockQty <= 0;
    const effectiveTier = product.aiPriceTier ?? product.priceTier;
    const discountLabel = formatDiscountSummary(product);
    const theme = PASTEL_CARD_THEMES[cardIdx % PASTEL_CARD_THEMES.length];

    return (
      <div key={product.id} className="relative">
        <CatalogCardDecorations variant={cardIdx} />

        <article
          className={`relative z-10 h-full flex flex-col justify-between bg-white rounded-[34px] border-2 transition-all duration-150 overflow-hidden ${
            isSelected
              ? 'border-[#1D63DC] ring-4 ring-[#1D63DC]/15 shadow-[0_16px_38px_rgba(29,99,220,0.18)]'
              : `${theme.border} ${theme.shadow}`
          }`}
        >
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="catalog_detail"
          positionClass="top-3 right-3"
        />
        <div>
          <div className="p-2.5 sm:p-3 pb-0">
            <div className="relative rounded-[26px] overflow-hidden border border-[#E6F1FC] bg-[#F6FAFF]">
              <ProductVisual
                categorySlug={product.categorySlug}
                photoUrl={product.primaryPhotoUrl}
                alt={`${product.brand} ${product.name}`}
                className="w-full aspect-[4/3]"
              />
              <span
                className={`absolute top-2.5 left-2.5 z-10 w-10 h-10 rounded-full bg-white/95 border-2 ${theme.badgeBorder} shadow-xs flex items-center justify-center`}
              >
                <CategoryIconBadge slug={product.categorySlug} className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="px-5 pt-4 pb-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#4B617A] truncate">
                <span>{product.brand}</span>
                {product.sizeVolume ? (
                  <>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span>{product.sizeVolume}</span>
                  </>
                ) : null}
              </p>
              {effectiveTier && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D3557] shrink-0">
                  <TierBadgeIcon tier={effectiveTier} className="w-3.5 h-3.5" />
                  {effectiveTier}
                </span>
              )}
            </div>

            <div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#162742] leading-snug">
                {product.name}
              </h3>
              {(product.variant || product.ageRecommendation) && (
                <p className="text-xs text-[#4C627A] mt-0.5 truncate">
                  {[product.variant, product.ageRecommendation].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className="pt-1 flex items-end justify-between gap-2">
              <div>
                {discountLabel && product.originalPrice && (
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                      {formatRupiah(product.originalPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-rose-700">{discountLabel}</span>
                  </div>
                )}
                <p className="font-mono text-xl font-bold text-[#0F4C81] tabular-nums leading-none">
                  {formatRupiah(product.storePrice)}
                </p>
              </div>
              <span
                className={`text-xs font-bold shrink-0 ${
                  outOfStock ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {outOfStock ? 'Stok Habis' : `Stok ${product.stockQty}`}
              </span>
            </div>

            <p className="text-sm text-[#3E5066] line-clamp-2 leading-relaxed pt-1">
              {product.description ||
                product.benefits ||
                'Informasi lengkap & komposisi tersedia di detail produk.'}
            </p>
          </div>
        </div>

        <div className="px-5 pb-5 pt-3 flex flex-col gap-2.5 border-t border-[#EEF5FC] bg-[#FAFDFE]">
          <button
            type="button"
            onClick={() => handleOpenDetail(product)}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-white border-2 border-[#D4E7FA] hover:bg-[#F2F8FF] text-[#1D3557] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Informasi &amp; Komposisi
          </button>

          <button
            type="button"
            disabled={maxReached || outOfStock}
            onClick={() => onToggleSelectProduct(product)}
            className={`w-full min-h-[44px] px-4 py-2 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              isSelected
                ? 'bg-[#1D63DC] text-white hover:bg-[#1754BE]'
                : outOfStock || maxReached
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'bg-[#EBF4FF] text-[#1D63DC] border-2 border-[#BFE0FA] hover:bg-[#DCEAFE]'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                Dipilih untuk Dibandingkan
              </>
            ) : outOfStock ? (
              'Stok Habis'
            ) : maxReached ? (
              'Maksimal 3 Produk'
            ) : (
              'Pilih untuk Dibandingkan'
            )}
          </button>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onBuyProduct(product)}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#2F7AF8] to-[#1D63DC] hover:from-[#226CEB] hover:to-[#1754BE] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-[0_6px_16px_rgba(29,99,220,0.25)] disabled:shadow-none"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            {outOfStock ? 'Stok Habis' : 'Beli'}
          </button>
        </div>
        </article>
      </div>
    );
  };

  const groupedByTier: Array<{ tier: PriceTier; items: ProductRecord[] }> = (
    ['GOLD', 'PLATINUM', 'PREMIUM'] as PriceTier[]
  )
    .filter((tier) => tierFilter === 'ALL' || tierFilter === tier)
    .map((tier) => ({
      tier,
      items: filteredCategoryProducts.filter((p) => (p.aiPriceTier ?? p.priceTier) === tier),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 pb-28 space-y-6 overflow-x-clip">
      {/* Structured Pastel Header & Search Bar */}
      <div className="relative bg-white/94 backdrop-blur-md rounded-[30px] border-2 border-[#CBE4FA] p-4 sm:p-5 pr-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_10px_28px_rgba(120,170,220,0.14)]">
        <TrialInfoBadge
          enabled={trialBadgeEnabled}
          featureKey="catalog_search"
          positionClass="top-2.5 right-2.5"
        />
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={activeCategory || activeSearchQuery ? handleBackToCategories : onBackHome}
            aria-label={activeCategory || activeSearchQuery ? 'Semua Kategori' : 'Halaman Utama'}
            className="min-h-[46px] px-4 py-2 rounded-full bg-[#EBF4FF] hover:bg-[#DCEAFE] border-2 border-[#BFE0FA] text-[#1D63DC] font-display font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {activeCategory || activeSearchQuery ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                Semua Kategori
              </>
            ) : (
              <>
                <Home className="w-4 h-4" />
                Beranda
              </>
            )}
          </button>

          <div className="flex items-center gap-3 min-w-0">
            {activeCategory && (
              <span className="w-10 h-10 rounded-full bg-[#EAF4FF] border-2 border-[#BFE0FA] flex items-center justify-center shrink-0">
                <CategoryIconBadge slug={activeCategory} className="w-5 h-5" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#162742] truncate">
                {activeSearchQuery
                  ? `Hasil Pencarian: "${activeSearchQuery}"`
                  : activeCategory
                    ? CATEGORY_MAP[activeCategory]?.name
                    : 'Katalog Produk Bayi & Ibu'}
              </h1>
              <p className="text-xs sm:text-sm text-[#4B617A] truncate">
                {store.name} ·{' '}
                {activeCategory
                  ? selectedBrand !== 'ALL'
                    ? `Menampilkan brand ${selectedBrand}`
                    : 'Pilih brand atau lihat produk dari harga ekonomis hingga premium'
                  : 'Pilih kategori produk atau cari merek favorit Anda'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 sm:w-80">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#1D63DC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari susu, popok, botol, merek..."
                aria-label="Cari produk bayi"
                className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-full bg-white border-2 border-[#B7D7F6] text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D63DC] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-[46px] px-5 py-2 rounded-full bg-gradient-to-b from-[#2F7AF8] to-[#1D63DC] hover:from-[#226CEB] hover:to-[#1754BE] text-white text-sm font-display font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_rgba(29,99,220,0.24)]"
            >
              Cari
            </button>
          </form>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCheckout}
              className="min-h-[46px] px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              Rincian Belanja ({cartCount})
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRating}
            className="min-h-[46px] px-5 py-2 rounded-full bg-gradient-to-b from-[#FFE89E] via-[#FFDC7A] to-[#FFC95B] hover:brightness-[1.03] border border-[#F3BD52] text-[#1D2D44] text-sm font-display font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_rgba(245,180,65,0.26)]"
          >
            <Star className="w-4 h-4 text-amber-600 fill-amber-500" />
            Beri Penilaian
          </button>
        </div>
      </div>

      {/* Contextual pastel helper strip when opened via Beranda's 3 main buttons */}
      {initialIntent && (
        <div
          className={`rounded-3xl border-2 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm ${
            initialIntent === 'compare'
              ? 'bg-[#EAF4FF] border-[#BBDDFB] text-[#173A63]'
              : initialIntent === 'recommend'
                ? 'bg-[#FFF9DC] border-[#F4DB93] text-[#4C3A12]'
                : 'bg-[#FFEDF3] border-[#F6C5D6] text-[#5B2138]'
          }`}
        >
          <p className="font-medium leading-snug">
            {initialIntent === 'compare' &&
              'Mode Bandingkan Produk: Pilih kategori di bawah, lalu centang 2–3 produk untuk dibandingkan otomatis oleh AI.'}
            {initialIntent === 'recommend' &&
              'Mode Rekomendasi AI: Buka kategori produk untuk melihat pilihan Gold (Ekonomis), Platinum, hingga Premium, lalu jalankan perbandingan AI.'}
            {initialIntent === 'info' &&
              'Mode Informasi Lengkap: Pilih kategori atau cari produk, lalu ketuk tombol "Informasi & Komposisi" untuk melihat detail bahan dan anjuran usia.'}
          </p>
          {onClearIntent && (
            <button
              type="button"
              onClick={onClearIntent}
              aria-label="Tutup panduan"
              className="w-9 h-9 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* B.1 STRUCTURED CATEGORY GRID WITH BABY-THEMED PASTEL CARDS & SMOOTH 2-SECOND ROTATION */}
      {!activeCategory && !activeSearchQuery && (
        <section aria-label="Daftar Kategori Produk" className="space-y-4">
          {showcaseLoading && visibleCategories.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-[34px] border-2 border-[#CBE4FA] h-[340px] animate-pulse"
                />
              ))}
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="bg-white rounded-[34px] border-2 border-[#CBE4FA] p-10 text-center shadow-[0_14px_34px_rgba(115,170,225,0.16)] space-y-3">
              <p className="font-display text-xl font-extrabold text-[#162742]">
                Belum Ada Kategori Produk Tersedia
              </p>
              <p className="text-sm text-[#4B617A] max-w-md mx-auto">
                Saat ini belum ada produk dengan stok tersedia di katalog toko. Silakan kembali ke
                Beranda atau hubungi pegawai toko.
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[46px] px-6 py-2.5 rounded-full bg-gradient-to-b from-[#2F7AF8] to-[#1D63DC] text-white font-display font-bold text-sm cursor-pointer shadow-[0_6px_16px_rgba(29,99,220,0.28)]"
              >
                Kembali ke Beranda
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
              {visibleCategories.map((cat, idx) => {
                const catPhotos = categoryPhotosMap.get(cat.slug) || [];
                const catCount = cat.availableCount;
                const theme = PASTEL_CARD_THEMES[idx % PASTEL_CARD_THEMES.length];

                return (
                  <div key={cat.slug} className="relative">
                    <CatalogCardDecorations variant={idx} />
                    <TrialInfoBadge
                      enabled={trialBadgeEnabled}
                      featureKey="catalog_categories"
                      positionClass="top-3 right-3"
                    />

                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat.slug)}
                      className={`group relative z-10 w-full h-full text-left bg-white rounded-[34px] border-2 ${theme.border} ${theme.shadow} overflow-hidden transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex flex-col`}
                    >
                      <div className="p-2.5 sm:p-3 pb-0 w-full">
                        <div className="relative w-full aspect-[4/3] rounded-[26px] bg-[#F4F8FD] border border-[#E6F1FC] overflow-hidden">
                          <RotatingCategoryVisual
                            categorySlug={cat.slug}
                            fallbackUrl={cat.imageUrl || ''}
                            photos={catPhotos}
                            alt={cat.name}
                          />
                          <span
                            className={`absolute top-3 left-3 z-10 w-11 h-11 rounded-full bg-white/95 border-2 ${theme.badgeBorder} shadow-xs flex items-center justify-center`}
                          >
                            <CategoryIconBadge slug={cat.slug} className="w-5 h-5" />
                          </span>
                        </div>
                      </div>

                      <div className="px-5 pt-4 pb-5 flex-1 flex flex-col justify-between gap-4 w-full">
                        <div>
                          <h2 className="font-display text-xl sm:text-[22px] font-extrabold text-[#162742] group-hover:text-[#1D63DC] transition-colors leading-tight">
                            {cat.name}
                          </h2>
                          <p className="text-sm text-[#3E5066] mt-1 leading-snug">{cat.subtitle}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EEF5FC]">
                          <span className="text-sm font-bold text-[#1E2E44] tabular-nums">
                            {catCount > 0 ? `${catCount} Produk` : 'Lihat Katalog'}
                          </span>
                          <span className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-b from-[#2F7AF8] to-[#1D63DC] group-hover:from-[#226CEB] group-hover:to-[#1754BE] text-white font-display font-extrabold text-sm inline-flex items-center gap-1.5 shadow-[0_6px_16px_rgba(29,99,220,0.28)] group-hover:translate-x-0.5 transition-all whitespace-nowrap shrink-0">
                            Buka Kategori →
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* B.2 PRODUCT LISTING (CATEGORY WITH BRAND LISTING OR SEARCH) */}
      {(activeCategory || activeSearchQuery) && (
        <section className="space-y-6">
          {/* Brand Listing for the opened Category */}
          {activeCategory && products.length > 0 && (
            <div className="bg-white/95 rounded-[30px] border-2 border-[#BFE0FA] p-4 sm:p-5 space-y-3 shadow-[0_10px_28px_rgba(120,170,220,0.14)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#162742]">
                    Daftar Brand di {CATEGORY_MAP[activeCategory]?.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4B617A]">
                    Ketuk nama brand di bawah untuk melihat produk dari merek pilihan Anda.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#1D63DC] shrink-0 tabular-nums">
                  {brandsInCategory.length} Brand · {products.length} Produk
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedBrand('ALL')}
                  className={`min-h-[44px] px-4 py-2 rounded-full border-2 font-display font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    selectedBrand === 'ALL'
                      ? 'bg-[#1D63DC] border-[#1D63DC] text-white shadow-[0_4px_12px_rgba(29,99,220,0.28)]'
                      : 'bg-[#F4F9FF] border-[#CBE4FA] text-[#1D3557] hover:border-[#6EA8F5]'
                  }`}
                >
                  <span>Semua Brand</span>
                  <span className="text-xs opacity-85 font-sans tabular-nums">
                    ({products.length})
                  </span>
                </button>

                {brandsInCategory.map((b) => {
                  const isActive = selectedBrand.toLowerCase() === b.key;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setSelectedBrand(isActive ? 'ALL' : b.label)}
                      className={`min-h-[44px] px-4 py-2 rounded-full border-2 font-display font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#1D63DC] border-[#1D63DC] text-white shadow-[0_4px_12px_rgba(29,99,220,0.28)]'
                          : 'bg-white border-[#CBE4FA] text-[#162742] hover:bg-[#F2F8FF] hover:border-[#6EA8F5]'
                      }`}
                    >
                      <span>{b.label}</span>
                      <span className="text-xs opacity-80 font-sans tabular-nums">
                        ({b.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tier Filter Bar & Competitor Price Grouping Info */}
          {activeCategory && products.length > 0 && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-[28px] border-2 border-[#D4E7FA] p-4 shadow-xs">
              <div className="flex items-start gap-2.5 text-sm text-slate-700">
                <Info className="w-5 h-5 text-[#1D63DC] shrink-0 mt-0.5" />
                <p>
                  <strong className="font-semibold text-slate-900">Kelompok Harga AI:</strong>{' '}
                  Pengelompokan <strong>Gold</strong>, <strong>Platinum</strong>, dan{' '}
                  <strong>Premium</strong> membantu Anda membandingkan kelas harga produk secara
                  cepat sesuai anggaran keluarga.
                </p>
              </div>

              <div className="flex items-center gap-1.5 p-1 bg-[#F0F7FF] rounded-full border border-[#D4E7FA] shrink-0 self-start lg:self-auto">
                {(
                  [
                    { key: 'ALL', label: 'Semua' },
                    { key: 'GOLD', label: 'Gold' },
                    { key: 'PLATINUM', label: 'Platinum' },
                    { key: 'PREMIUM', label: 'Premium' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTierFilter(tab.key)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      tierFilter === tab.key
                        ? 'bg-white text-[#162742] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.key !== 'ALL' && (
                      <TierBadgeIcon tier={tab.key} className="w-3.5 h-3.5" />
                    )}
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-[34px] border-2 border-[#CBE4FA] h-[420px] animate-pulse"
                />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-6 text-red-800 text-sm">
              {errorMsg}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-[34px] border-2 border-[#CBE4FA] p-10 text-center shadow-xs">
              <p className="font-display text-xl font-extrabold text-[#162742] mb-2">
                Produk tidak ditemukan
              </p>
              <p className="text-sm text-[#4B617A] mb-6">
                Coba gunakan kata kunci lain atau pilih salah satu kategori produk yang tersedia.
              </p>
              <button
                type="button"
                onClick={handleBackToCategories}
                className="min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-b from-[#2F7AF8] to-[#1D63DC] text-white font-display font-bold text-sm cursor-pointer shadow-[0_6px_16px_rgba(29,99,220,0.28)]"
              >
                Lihat Semua Kategori
              </button>
            </div>
          ) : activeSearchQuery ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 sm:gap-7">
              {products.map((product, idx) => renderProductCard(product, idx))}
            </div>
          ) : groupedByTier.length === 0 ? (
            <div className="bg-white rounded-[34px] border-2 border-[#CBE4FA] p-8 text-center shadow-xs space-y-4">
              <p className="font-display text-lg font-extrabold text-[#162742]">
                Tidak ada produk pada filter ini
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand('ALL');
                  setTierFilter('ALL');
                }}
                className="min-h-[44px] px-5 py-2 rounded-full bg-[#EBF4FF] border-2 border-[#BFE0FA] text-[#1D63DC] font-display font-bold text-sm cursor-pointer"
              >
                Tampilkan Semua Produk Kategori Ini
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {groupedByTier.map(({ tier, items }) => {
                const meta = TIER_META[tier];
                return (
                  <div key={tier} className="space-y-5">
                    <div
                      className={`rounded-3xl border-2 ${meta.border} ${meta.headerBg} px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
                    >
                      <h2
                        className={`font-display text-base sm:text-lg font-extrabold flex items-center gap-2 ${meta.accentText}`}
                      >
                        <TierBadgeIcon tier={tier} className="w-5 h-5" />
                        {meta.shortLabel}
                      </h2>
                      <span className="text-xs sm:text-sm text-slate-600">{meta.subtitle}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 sm:gap-7">
                      {items.map((product, idx) => renderProductCard(product, idx))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* PRODUCT DETAIL MODAL */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDetailProduct(null);
            }
          }}
        >
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-xl">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  aria-label="Kembali ke daftar produk"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Kembali</span>
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 truncate">
                    {detailProduct.brand} · {CATEGORY_MAP[detailProduct.categorySlug]?.name}
                  </p>
                  <h2
                    id="detail-modal-title"
                    className="font-display text-base sm:text-xl font-bold text-slate-900 truncate"
                  >
                    {detailProduct.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label="Tutup detail produk"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-5">
                  <ProductVisual
                    categorySlug={detailProduct.categorySlug}
                    photoUrl={detailProduct.primaryPhotoUrl}
                    alt={detailProduct.name}
                    className="w-full aspect-square rounded-2xl border border-slate-200"
                  />
                </div>
                <div className="sm:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      {formatDiscountSummary(detailProduct) && detailProduct.originalPrice && (
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                            {formatRupiah(detailProduct.originalPrice)}
                          </span>
                          <span className="text-xs font-bold text-rose-700">
                            {formatDiscountSummary(detailProduct)}
                          </span>
                        </div>
                      )}
                      <span className="font-mono text-2xl font-bold text-[#0F4C81] tabular-nums">
                        {formatRupiah(detailProduct.storePrice)}
                      </span>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        detailProduct.stockQty > 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {detailProduct.stockQty > 0
                        ? `Tersedia (${detailProduct.stockQty} di toko)`
                        : 'Stok Habis'}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-100">
                    <div>
                      <dt className="text-slate-500 text-xs">Varian</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.variant || 'Standar'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">Ukuran / Isi</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.sizeVolume || 'Belum tersedia'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">Rekomendasi Usia Pakai</dt>
                      <dd className="font-medium text-slate-900">
                        {detailProduct.ageRecommendation || 'Lihat petunjuk kemasan'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 text-xs">Kelompok Harga</dt>
                      <dd className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                        {(detailProduct.aiPriceTier ?? detailProduct.priceTier) && (
                          <TierBadgeIcon
                            tier={(detailProduct.aiPriceTier ?? detailProduct.priceTier)!}
                            className="w-4 h-4"
                          />
                        )}
                        {detailProduct.aiPriceTier || detailProduct.priceTier || 'Harga Toko'}
                      </dd>
                    </div>
                  </dl>

                  {detailProduct.competitorPriceNote && (
                    <p className="text-xs text-slate-600 bg-sky-50/70 border border-sky-100 rounded-xl p-2.5">
                      {detailProduct.competitorPriceNote}
                    </p>
                  )}

                  {detailProduct.description && (
                    <p className="text-sm text-slate-700 leading-relaxed pt-1">
                      {detailProduct.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
                <div className="bg-[#F8FBFE] rounded-2xl p-4 border border-slate-200/80">
                  <h3 className="font-display font-bold text-slate-900 mb-1.5">
                    Bahan-Bahan &amp; Spesifikasi
                  </h3>
                  <p className="text-slate-700 leading-relaxed mb-2">
                    <span className="font-semibold">Komposisi / Bahan:</span>{' '}
                    {detailProduct.composition || 'Informasi belum tersedia'}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-semibold">Spesifikasi:</span>{' '}
                    {detailProduct.specifications || 'Informasi belum tersedia'}
                  </p>
                </div>

                <div className="bg-[#F8FBFE] rounded-2xl p-4 border border-slate-200/80">
                  <h3 className="font-display font-bold text-slate-900 mb-1.5">
                    Manfaat &amp; Petunjuk Penggunaan
                  </h3>
                  <p className="text-slate-700 leading-relaxed mb-2">
                    <span className="font-semibold">Manfaat:</span>{' '}
                    {detailProduct.benefits || 'Informasi belum tersedia'}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-semibold">Cara Pakai:</span>{' '}
                    {detailProduct.usageInstructions || 'Informasi belum tersedia'}
                  </p>
                </div>
              </div>

              {/* Ulasan Konsumen terikat store_id + product_id (tanpa panggilan AI) */}
              <div className="bg-[#FFFDF6] rounded-2xl p-4 border border-[#F3DFB1] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-slate-900">
                      Ulasan Konsumen
                    </h3>
                    <p className="text-xs text-slate-600">
                      {reviewSummary.totalReviews > 0
                        ? `Rata-rata ${reviewSummary.averageRating.toFixed(1)} / 5 dari ${reviewSummary.totalReviews} ulasan produk di toko ini`
                        : 'Belum ada ulasan untuk produk ini. Jadilah yang pertama memberi ulasan.'}
                    </p>
                  </div>
                  {reviewSummary.totalReviews > 0 && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFE9A3] border border-[#F2C964] text-xs font-extrabold text-[#593F0A]">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                      {reviewSummary.averageRating.toFixed(1)} ({reviewSummary.totalReviews})
                    </span>
                  )}
                </div>

                <form onSubmit={handleSubmitProductReview} className="space-y-2.5 bg-white rounded-xl p-3 border border-amber-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">Beri Rating Produk:</span>
                    <div className="flex items-center gap-1">
                      {([1, 2, 3, 4, 5] as const).map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setReviewRating(starVal)}
                          aria-label={`Beri ${starVal} bintang`}
                          className="p-1 rounded-lg hover:bg-amber-50 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              starVal <= reviewRating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Nama Anda (opsional)"
                      maxLength={60}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Tulis pengalaman/ulasan produk..."
                      maxLength={400}
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {reviewNotice ? (
                      <p className="text-xs font-medium text-emerald-700">{reviewNotice}</p>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Tersimpan aman untuk toko ini
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#1D63DC] hover:bg-[#1754BE] disabled:bg-slate-300 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      {reviewSubmitting ? 'Menyimpan...' : 'Kirim Ulasan'}
                    </button>
                  </div>
                </form>

                {productReviews.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {productReviews.slice(0, 6).map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white rounded-xl p-2.5 border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">{rev.customer_name}</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-500" />
                            ))}
                          </span>
                        </div>
                        {rev.comment && <p className="text-slate-600 leading-snug">{rev.comment}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    Sumber informasi: {detailProduct.verifiedSource || 'Data terverifikasi toko'}
                  </span>
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={
                      detailProduct.stockQty <= 0 ||
                      (!selectedIds.has(detailProduct.id) && selectedProducts.length >= 3)
                    }
                    onClick={() => {
                      onToggleSelectProduct(detailProduct);
                      setDetailProduct(null);
                    }}
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 disabled:bg-slate-200 disabled:text-slate-500 text-[#1D63DC] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {detailProduct.stockQty <= 0
                      ? 'Stok Habis'
                      : selectedIds.has(detailProduct.id)
                        ? 'Hapus dari Perbandingan'
                        : 'Pilih untuk Bandingkan'}
                  </button>

                  <button
                    type="button"
                    disabled={detailProduct.stockQty <= 0}
                    onClick={() => {
                      const target = detailProduct;
                      setDetailProduct(null);
                      onBuyProduct(target);
                    }}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    {detailProduct.stockQty <= 0 ? 'Stok Habis' : 'Beli Sekarang'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* B.3 STICKY BOTTOM COMPARISON BAR */}
      {selectedProducts.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg">
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 pr-10 flex items-center justify-between gap-3">
            <TrialInfoBadge
              enabled={trialBadgeEnabled}
              featureKey="catalog_compare_bar"
              positionClass="top-2 right-2"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {selectedProducts.length}/3 produk dipilih untuk dibandingkan
              </p>
              <p className="text-xs text-slate-600 truncate">
                {selectedProducts.map((p) => p.name).join(' · ')}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onResetSelection}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={selectedProducts.length < 2}
                onClick={onStartAIComparison}
                className="min-h-[44px] px-4 sm:px-6 py-2 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                {selectedProducts.length < 2 ? 'Pilih Min. 2 Produk' : 'BANDINGKAN DENGAN AI'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
