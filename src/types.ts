export type CategorySlug =
  | 'susu-bayi'
  | 'popok'
  | 'skincare-bayi'
  | 'botol-susu'
  | 'dot-bayi'
  | 'perlengkapan-makan'
  | 'perlengkapan-ibu-bayi';

export type PriceTier = 'GOLD' | 'PLATINUM' | 'PREMIUM';

export type SubscriptionPlanId = '3_months' | '6_months' | '12_months';
export type AdOwnerType = 'none' | 'store' | 'developer';

export interface SubscriptionPlanOption {
  id: SubscriptionPlanId;
  label: string;
  months: number;
  price: number;
  priceLabel: string;
}

export interface StorePublicInfo {
  id: number;
  userId: string;
  name: string;
  isActive: boolean;
  isSubscriptionValid: boolean;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionEndAt: string | null;
  blockReason: string;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adEndAt: string | null;
  isAdPackageValid: boolean;
}

export interface StoreAdminRecord extends StorePublicInfo {
  subscriptionPrice: number;
  subscriptionStartAt: string | null;
  adPrice: number;
  adStartAt: string | null;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdVideoRecord {
  id: number | string;
  ownerType: 'store' | 'developer';
  storeId: number | null;
  slotNumber: number;
  videoUrl: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdBannerRecord {
  id: number | string;
  ownerType: 'store' | 'developer';
  storeId: number | null;
  slotNumber: number;
  imageUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface HomeAdsPayload {
  hasAds: boolean;
  hasVideoAds: boolean;
  hasBannerAds: boolean;
  adSource: 'store' | 'developer' | 'none';
  topVideos: AdVideoRecord[];
  bottomVideos: AdVideoRecord[];
  banners: AdBannerRecord[];
}

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  subtitle: string;
  imageUrl?: string;
}

export interface ProductRecord {
  id: number;
  storeId: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  // Layer 2: Specs & Info
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  aiVerified: boolean;
  aiPriceTier: PriceTier | null;
  competitorPriceNote: string;
  // Layer 3: Photos
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  // Layer 4: Store Inventory & Pricing
  storePrice: number;
  stockQty: number;
  // Computed display tier
  priceTier?: PriceTier;
}

export interface ProductComparisonItemAnalysis {
  productId: number;
  productName: string;
  brand: string;
  storePrice: number;
  sizeVolume: string;
  compositionOrSpecs: string;
  pros: string[];
  consOrLimitations: string[];
  suitabilityScoreNote: string;
}

export interface AIComparisonResult {
  summaryHeadline: string;
  recommendedProductId: number;
  recommendedProductName: string;
  recommendationReason: string;
  keyDifferences: string[];
  sizeAndPriceComparison: string;
  productBreakdowns: ProductComparisonItemAnalysis[];
  missingDataNotes: string[];
  medicalConsultNotice: string;
  requiresHealthcareConsultation: boolean;
}

export interface AIStaffLookupResult {
  name: string;
  brand: string;
  variant: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  sizeVolume: string;
  usageInstructions: string;
  ageRecommendation: string;
  officialPhotoUrl: string;
  verifiedSourceSummary: string;
  recommendedPriceTier: PriceTier;
  competitorPriceNote: string;
  groundingUrls: Array<{ title: string; uri: string }>;
  missingFieldsNote: string;
}

export type ReportDateFilter = 'today' | 'week' | 'month' | 'custom';

export interface DashboardReport {
  filter: ReportDateFilter;
  customDate: string;
  consumerActivity: {
    totalAppSessions: number;
    totalSearches: number;
    totalProductViews: number;
    totalComparisons: number;
    mostComparedProducts: Array<{
      productId: number;
      name: string;
      brand: string;
      compareCount: number;
    }>;
    zeroResultSearches: Array<{
      queryText: string;
      searchCount: number;
      lastSearchedAt: string;
    }>;
  };
  satisfaction: {
    totalRatings: number;
    star1Count: number;
    star2Count: number;
    star3Count: number;
    star1Pct: number;
    star2Pct: number;
    star3Pct: number;
    averageRating: number;
  };
  productReport: Array<{
    productId: number;
    name: string;
    brand: string;
    categorySlug: CategorySlug;
    storePrice: number;
    stockQty: number;
    viewCount: number;
    compareCount: number;
  }>;
}
