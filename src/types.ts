export type CategorySlug =
  | 'susu-bayi'
  | 'popok'
  | 'skincare-bayi'
  | 'botol-susu'
  | 'dot-bayi'
  | 'perlengkapan-makan'
  | 'perlengkapan-ibu-bayi'
  | 'perlengkapan-jalan-bayi';

export type PriceTier = 'GOLD' | 'PLATINUM' | 'PREMIUM';

export type DiscountType = 'none' | 'percent' | 'nominal';
export type PlanDiscountType = 'percent' | 'nominal';

export interface PlanPackageConfig {
  name: string;
  price: number;
  discountEnabled: boolean;
  discountType: PlanDiscountType;
  discountValue: number;
}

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
  store_id?: number;
  userId: string;
  ownerUserId?: string;
  name: string;
  isActive: boolean;
  isRegistered?: boolean;
  isSubscriptionValid: boolean;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionEndAt: string | null;
  blockReason: string;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adEndAt: string | null;
  isAdPackageValid: boolean;
  isTrial?: boolean;
  createdBySalesId?: string;
  createdBySalesName?: string;
  discountType?: DiscountType;
  discountValue?: number;
  finalTotalPrice?: number;
  paymentNote?: string;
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

export const MAX_AD_BRANDS = 10;

export interface AdVideoRecord {
  id: number | string;
  ownerType: 'store' | 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  videoUrl: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdBannerRecord {
  id: number | string;
  ownerType: 'store' | 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  imageUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdBrandCampaignSummary {
  brandKey: string;
  brandName: string;
  packageMonths: number;
  expiresAt: string | null;
  videoCount: number;
  bannerCount: number;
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

export interface StoreCategoryRecord extends CategoryInfo {
  store_id: number;
  productCount: number;
  availableCount: number;
}

export interface ProductRecord {
  id: number;
  storeId: number;
  store_id?: number;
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
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePrice: number;
  stockQty: number;
  // Computed display tier
  priceTier?: PriceTier;
}

export interface ProductReviewRecord {
  id: string;
  store_id: number;
  product_id: number | null;
  session_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  customer_name?: string;
  comment?: string;
  created_at: string;
}

export interface AIProductSummary {
  id: number;
  store_id: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  storePrice: number;
  stockQty: number;
  priceTier?: PriceTier;
  aiPriceTier?: PriceTier | null;
  ageRecommendation: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  verifiedSource: string;
  aiVerified: boolean;
  competitorPriceNote: string;
}

export interface CartItem {
  product: ProductRecord;
  quantity: number;
}

export interface CustomerOrderInfo {
  customerName: string;
  whatsappNumber: string;
  note?: string;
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
  categorySlug?: CategorySlug;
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

export type OrderStatus = 'incoming' | 'printed';

export type PaymentMethodId = 'cash' | 'bank_transfer' | 'ewallet_qris';

export type OrderPaymentStatus =
  | 'waiting_cash'
  | 'pending_online'
  | 'paid'
  | 'failed'
  | 'expired';

export interface StorePaymentSettings {
  store_id: number;
  cashEnabled: boolean;
  bankTransferEnabled: boolean;
  ewalletQrisEnabled: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  ewalletProvider: string;
  ewalletAccountNumber: string;
  ewalletAccountName: string;
  qrisMerchantName: string;
  qrisPayload: string;
  qrisImageUrl: string;
  paymentInstructions: string;
  updatedAt: string;
}

export interface OnlinePaymentIntentResult {
  storeId: number;
  receiptNumber: string;
  paymentMethod: Extract<PaymentMethodId, 'bank_transfer' | 'ewallet_qris'>;
  paymentStatus: 'pending_online';
  paymentChannel: string;
  paymentReference: string;
  paymentTargetSummary: string;
  qrisPayload: string;
  paymentCommitHash: string;
  paymentExpiresAt: string;
  totalAmount: number;
}

export type OrderHistoryPeriod = 'daily' | 'weekly' | 'monthly';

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
  brandSalesSummary: BrandSalesSummary;
  brandSalesReport: BrandSalesRow[];
}

export interface SalesOrderItemRecord {
  productId: number;
  productName: string;
  brand: string;
  variant?: string;
  categorySlug: CategorySlug | string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SalesOrderRecord {
  id?: number;
  storeId: number;
  store_id?: number;
  receiptNumber: string;
  sessionId: string;
  customerName: string;
  whatsappNumber: string;
  note?: string;
  subtotalAmount: number;
  priorityFee: number;
  totalAmount: number;
  isPriorityOrder: boolean;
  status?: OrderStatus;
  printedAt?: string | null;
  printerName?: string;
  paymentMethod?: PaymentMethodId;
  paymentStatus?: OrderPaymentStatus;
  paymentChannel?: string;
  paymentReference?: string;
  paymentTargetSummary?: string;
  qrisPayload?: string;
  paymentVerifiedSource?: string;
  paymentCommitHash?: string;
  paymentVerificationProof?: string;
  paidAt?: string | null;
  paymentUpdatedAt?: string | null;
  paymentExpiresAt?: string | null;
  items: SalesOrderItemRecord[];
  createdAt: string;
}

export interface BrandSalesProductBreakdown {
  productId: number;
  productName: string;
  categorySlug: string;
  unitsSold: number;
  totalRevenue: number;
}

export interface BrandSalesRow {
  brand: string;
  unitsSold: number;
  transactionCount: number;
  totalRevenue: number;
  sharePct: number;
  products: BrandSalesProductBreakdown[];
}

export interface BrandSalesSummary {
  totalTransactions: number;
  totalUnitsSold: number;
  totalRevenue: number;
  totalPriorityOrders: number;
  topBrandName: string;
  topBrandUnits: number;
}

export type DevTab =
  | 'pelanggan'
  | 'antrean'
  | 'sales'
  | 'berlangganan'
  | 'berhenti'
  | 'iklan'
  | 'hapus';

export interface PricingConfigRecord {
  storePlans: {
    '3_months': number;
    '6_months': number;
    '12_months': number;
  };
  adPlans: {
    '3_months': number;
    '6_months': number;
    '12_months': number;
  };
  storePlanPackages?: {
    '3_months': PlanPackageConfig;
    '6_months': PlanPackageConfig;
    '12_months': PlanPackageConfig;
  };
  adPlanPackages?: {
    '3_months': PlanPackageConfig;
    '6_months': PlanPackageConfig;
    '12_months': PlanPackageConfig;
  };
  storeDiscountType: DiscountType;
  storeDiscountValue: number;
  adDiscountType: DiscountType;
  adDiscountValue: number;
  updatedAt: string;
}

export interface SalesAccountRecord {
  id: string;
  userId: string;
  name: string;
  region: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaltedCredentialVerifierPayload {
  userId: string;
  salt: string;
  hash: string;
  algo: 'pbkdf2' | 'iter-fnv';
  version: number;
}

export type StoreRequestStatus = 'pending' | 'approved' | 'rejected';

export interface StoreRegistrationRequestRecord {
  id: string;
  status: StoreRequestStatus;
  isActive: boolean;
  createdBySalesId: string;
  createdBySalesName: string;
  createdBySalesRegion: string;
  storeName: string;
  staffUserId: string;
  ownerUserId: string;
  staffAuthVerifier: SaltedCredentialVerifierPayload;
  ownerAuthVerifier: SaltedCredentialVerifierPayload;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionBasePrice: number;
  subscriptionPrice: number;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adBasePrice: number;
  adPrice: number;
  discountType: DiscountType;
  discountValue: number;
  finalTotalPrice: number;
  paymentNote: string;
  paymentProofUrl: string;
  rejectionReason?: string;
  approvedStoreId?: number | null;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string | null;
}

export interface DeveloperStateRecord {
  lastTab: DevTab;
  lastActivityText: string;
  lastUpdatedAt: string;
}

export interface DeveloperStoreBackupRow {
  id: number;
  store_code: string;
  user_id: string;
  owner_user_id?: string;
  name: string;
  staff_password_hash: string;
  owner_password_hash?: string;
  is_active: number;
  is_registered: number;
  subscription_plan: string | null;
  subscription_price: number;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  ad_mode: string;
  ad_plan: string | null;
  ad_price: number;
  ad_start_at: string | null;
  ad_end_at: string | null;
  created_at: string;
  updated_at: string;
}

