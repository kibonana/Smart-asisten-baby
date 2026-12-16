export type CategorySlug = string;

export type PriceTier = 'GOLD' | 'PLATINUM' | 'PREMIUM';

export type DiscountType = 'none' | 'percent' | 'nominal';

export type AdOwnerType = 'none' | 'developer';

export interface StorePublicInfo {
  id: number;
  store_id?: number;
  userId: string;
  ownerUserId?: string;
  name: string;
  ownerName?: string;
  address?: string;
  province?: string;
  city?: string;
  businessCategory?: string;
  latitude?: number | null;
  longitude?: number | null;
  parentStoreId?: number | null;
  isBranch?: boolean;
  branchLabel?: string;
  isActive: boolean;
  isOpen?: boolean;
  isRegistered?: boolean;
  isSubscriptionValid: boolean;
  blockReason: string;
  adMode: AdOwnerType;
  isAdPackageValid: boolean;
}

export interface StoreAdminRecord extends StorePublicInfo {
  productCount: number;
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

export type StaffAccountRole = 'staff' | 'sprinter';

export interface StoreStaffAccount {
  id: string;
  storeId: number;
  parentStoreId?: number | null;
  userId: string;
  name: string;
  role?: StaffAccountRole;
  isActive: boolean;
  authVerifier?: SaltedCredentialVerifierPayload;
  createdAt: string;
  updatedAt: string;
}

export interface ConsumerAccount {
  id: string;
  name: string;
  phone: string;
  userId: string;
  authVerifier?: SaltedCredentialVerifierPayload;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessCategoryRecord {
  id: string;
  name: string;
  slug: string;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_AD_SLOT_COUNT = 5;

export interface AdVideoRecord {
  id: number | string;
  ownerType: 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  videoUrl: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  brandName?: string;
  targetCategory?: string;
  targetProvince?: string;
  targetCity?: string;
  targetStoreIds?: number[];
  createdAt: string;
  updatedAt: string;
}

export interface AdBannerRecord {
  id: number | string;
  ownerType: 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  imageUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  targetCategory?: string;
  targetProvince?: string;
  targetCity?: string;
  targetStoreIds?: number[];
  createdAt: string;
  updatedAt: string;
}

export interface HomeAdsPayload {
  hasAds: boolean;
  hasVideoAds: boolean;
  hasBannerAds: boolean;
  adSource: 'developer' | 'none';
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
  createdAt?: string;
  updatedAt?: string;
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
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  priceTier?: PriceTier;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePrice: number;
  stockQty: number;
}

export interface ExcelProductRow {
  rowNumber: number;
  name: string;
  barcode: string;
  price: number;
  valid: boolean;
  reason?: string;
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

export interface CartItem {
  product: ProductRecord;
  quantity: number;
}

export interface CustomerOrderInfo {
  customerName: string;
  whatsappNumber: string;
  note?: string;
}

export type ReportDateFilter = 'today' | 'week' | 'month' | 'custom';

export type OrderStatus =
  | 'incoming'
  | 'preparing'
  | 'ready_for_pickup'
  | 'printed'
  | 'cancelled';

export type OrderItemPrepStatus = 'pending' | 'ready' | 'empty';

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
  prepStatus?: OrderItemPrepStatus;
  checked?: boolean;
  originalLineTotal?: number;
}

export interface ServiceFeeConfig {
  totalFee: number;
  developerShare: number;
  storeShare: number;
  maxLateDays: number;
  updatedAt: string;
}

export type BillingSettlementStatus = 'unpaid' | 'pending_verification' | 'paid';

export type BillingDueStatus = 'settled' | 'ok' | 'warning' | 'overdue';

export interface BillingSettlementRecord {
  id: string;
  rootStoreId: number;
  storeId: number;
  status: BillingSettlementStatus;
  settledUntilAt: string;
  lastOrderCount: number;
  lastTotalFee: number;
  lastDeveloperShare: number;
  lastStoreShare: number;
  ownerNote: string;
  confirmedAt: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export interface BillingBranchBreakdown {
  storeId: number;
  storeName: string;
  branchLabel: string;
  isBranch: boolean;
  city: string;
  province: string;
  businessCategory: string;
  cashCount: number;
  bankCount: number;
  ewalletCount: number;
  totalTransactions: number;
  totalServiceFee: number;
  totalDeveloperShare: number;
  totalStoreShare: number;
  oldestUnpaidAt: string | null;
  latestUnpaidAt: string | null;
}

export interface BillingGroupSummary {
  rootStoreId: number;
  mainStore: StorePublicInfo;
  branches: BillingBranchBreakdown[];
  cashCount: number;
  bankCount: number;
  ewalletCount: number;
  totalTransactions: number;
  totalServiceFee: number;
  totalDeveloperShare: number;
  totalStoreShare: number;
  oldestUnpaidAt: string | null;
  latestUnpaidAt: string | null;
  daysElapsed: number;
  daysRemaining: number;
  maxLateDays: number;
  dueStatus: BillingDueStatus;
  settlementStatus: BillingSettlementStatus;
  settlement: BillingSettlementRecord | null;
}

export interface SalesOrderRecord {
  id?: number;
  storeId: number;
  store_id?: number;
  receiptNumber: string;
  displayOrderNumber?: string;
  orderSequence?: number;
  orderDateKey?: string;
  sessionId: string;
  customerName: string;
  whatsappNumber: string;
  note?: string;
  subtotalAmount: number;
  priorityFee: number;
  serviceFee?: number;
  developerFeeShare?: number;
  storeFeeShare?: number;
  totalAmount: number;
  isPriorityOrder: boolean;
  status?: OrderStatus;
  assignedSprinterId?: string | null;
  assignedSprinterUserId?: string | null;
  assignedSprinterName?: string | null;
  claimedAt?: string | null;
  preparingStartedAt?: string | null;
  readyAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string;
  originalSubtotalAmount?: number;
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

export type DevTab = 'pelanggan' | 'tagihan' | 'kategori' | 'iklan' | 'info' | 'hapus';

export interface DeveloperStateRecord {
  lastTab: DevTab;
  lastActivityText: string;
  lastUpdatedAt: string;
}

export interface AppInfoItemRecord {
  id: string;
  question: string;
  answerImageUrl: string;
  imageWidth?: number;
  imageHeight?: number;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperStoreBackupRow {
  id: number;
  store_code: string;
  user_id: string;
  owner_user_id?: string;
  name: string;
  owner_name?: string;
  address?: string;
  province?: string;
  city?: string;
  business_category?: string;
  latitude?: number | null;
  longitude?: number | null;
  parent_store_id?: number | null;
  is_branch?: number;
  branch_label?: string;
  staff_password_hash: string;
  owner_password_hash?: string;
  is_active: number;
  is_registered: number;
  ad_mode: string;
  created_at: string;
  updated_at: string;
}
