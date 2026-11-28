import React, { useCallback, useEffect, useState } from 'react';
import babyBackdropImg from '../assets/images/baby_products_backdrop_1795885897672.jpg';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  FolderKanban,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  Package,
  PackageCheck,
  Paintbrush,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  formatDateId,
  formatRupiah,
} from '../constants/categories';
import {
  formatIndonesianDateLabel,
  getActiveIndonesianHolidayTheme,
} from '../utils/indonesianHolidays';
import {
  bindDeviceToStore,
  clearDeviceCustomBackground,
  deleteDeviceProduct,
  exportStoreBackupJson,
  getAllDeviceProducts,
  getDeviceCustomBackground,
  getDeviceStorageSummary,
  importStoreBackupJson,
  replaceDeviceProductRecord,
  saveDeviceCustomBackground,
  saveOfflineStoreVerifier,
  updateDeviceProductInventory,
  upsertDeviceProduct,
  verifyOfflineStoreLogin,
} from '../storage/deviceStoreDb';
import type {
  AIStaffLookupResult,
  CategorySlug,
  PriceTier,
  ProductRecord,
  StorePublicInfo,
} from '../types';
import { TierBadgeIcon } from './MockupIcons';
import { OwnerDashboardView } from './OwnerDashboardView';
import { ProductVisual } from './ProductVisual';
import { VideoAdsManager } from './VideoAdsManager';

interface StaffPortalViewProps {
  selectedStore: StorePublicInfo | null;
  onBackHome: () => void;
  onStoreAuthenticated?: (store: StorePublicInfo) => void;
  onAdsChanged?: () => void;
  onBackgroundChanged?: (dataUrl: string) => void;
}

type StaffTab = 'products' | 'inventory' | 'dashboard' | 'ads' | 'background';

const TIER_LABELS: Record<PriceTier, { label: string }> = {
  GOLD: { label: 'Gold' },
  PLATINUM: { label: 'Platinum' },
  PREMIUM: { label: 'Premium' },
};

interface ProductFormState {
  id?: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  aiVerified: boolean;
  aiPriceTier: PriceTier | '';
  competitorPriceNote: string;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  storePrice: string;
  stockQty: string;
}

const EMPTY_FORM: ProductFormState = {
  categorySlug: 'susu-bayi',
  name: '',
  brand: '',
  variant: '',
  sizeVolume: '',
  barcode: '',
  description: '',
  composition: '',
  specifications: '',
  benefits: '',
  usageInstructions: '',
  ageRecommendation: '',
  verifiedSource: '',
  aiVerified: false,
  aiPriceTier: '',
  competitorPriceNote: '',
  primaryPhotoUrl: '',
  frontPackagingUrl: '',
  backPackagingUrl: '',
  storePrice: '',
  stockQty: '',
};

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function compressBackgroundToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar background.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar background tidak valid.'));
      img.onload = () => {
        const maxDim = 1920;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function isRealValue(val: string | undefined): val is string {
  return Boolean(val && val.trim() && val.trim() !== 'Belum ditemukan');
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({
  selectedStore: _selectedStore,
  onBackHome,
  onStoreAuthenticated,
  onAdsChanged,
  onBackgroundChanged,
}) => {
  // In-memory staff token ONLY (never localStorage/sessionStorage)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [loggedInStore, setLoggedInStore] = useState<StorePublicInfo | null>(null);
  const [userIdInput, setUserIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');
  const [savingBackground, setSavingBackground] = useState(false);

  const [activeTab, setActiveTab] = useState<StaffTab>('products');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Quick inventory inline edits
  const [inventoryEdits, setInventoryEdits] = useState<
    Record<number, { price: string; stock: string; saving?: boolean }>
  >({});

  // Quick 1-click Photo + AI update per product card
  const [quickUpdatingId, setQuickUpdatingId] = useState<number | null>(null);

  // Product Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  // AI Lookup & Tier Classification Assistant state
  const [aiLookupLoading, setAiLookupLoading] = useState(false);
  const [aiTierLoading, setAiTierLoading] = useState(false);
  const [aiLookupResult, setAiLookupResult] = useState<AIStaffLookupResult | null>(null);
  const [aiApproved, setAiApproved] = useState(false);
  const [modalNotice, setModalNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<ProductRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Per-device storage metrics & backup
  const [storageSummary, setStorageSummary] = useState<{
    productCount: number;
    videoCount: number;
    bannerCount: number;
    usedMB: number;
    quotaMB: number;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const handleUnauthorized = useCallback(() => {
    setStaffToken(null);
    setLoggedInStore(null);
    setAuthError('Sesi pegawai berakhir atau masa langganan toko tidak aktif.');
  }, []);

  useEffect(() => {
    if (!loggedInStore?.id) {
      setCustomBackgroundUrl('');
      return;
    }
    getDeviceCustomBackground(loggedInStore.id)
      .then((url) => setCustomBackgroundUrl(url))
      .catch(() => setCustomBackgroundUrl(''));
  }, [loggedInStore?.id]);

  const loadProducts = useCallback(async (storeIdToLoad?: number) => {
    const targetStoreId = storeIdToLoad ?? loggedInStore?.id;
    if (!targetStoreId) return;
    setLoadingProducts(true);
    try {
      const [list, summary] = await Promise.all([
        getAllDeviceProducts(targetStoreId, true),
        getDeviceStorageSummary(targetStoreId),
      ]);
      setProducts(list);
      setStorageSummary(summary);
      const nextEdits: Record<number, { price: string; stock: string }> = {};
      for (const p of list) {
        nextEdits[p.id] = { price: String(p.storePrice), stock: String(p.stockQty) };
      }
      setInventoryEdits(nextEdits);
    } catch (err: any) {
      setBannerMessage({
        type: 'err',
        text: err?.message || 'Gagal memuat produk dari penyimpanan perangkat.',
      });
    } finally {
      setLoadingProducts(false);
    }
  }, [loggedInStore?.id]);

  useEffect(() => {
    if (staffToken && loggedInStore) {
      loadProducts(loggedInStore.id);
    }
  }, [staffToken, loggedInStore, loadProducts]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!userIdInput.trim() || !passwordInput) {
      setAuthError('User ID toko dan password wajib diisi.');
      return;
    }
    setAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isOnlineNow) {
        try {
          const res = await fetch('/api/staff/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: userIdInput.trim(), password: passwordInput }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'User ID atau password salah.');

          const boundStore = await bindDeviceToStore(data.store as StorePublicInfo);
          await saveOfflineStoreVerifier(boundStore, passwordInput);
          setStaffToken(data.token);
          setLoggedInStore(boundStore);
          setActiveTab('products');
          setPasswordInput('');
          onStoreAuthenticated?.(boundStore);
          return;
        } catch (err: any) {
          const isNetErr =
            err instanceof TypeError ||
            String(err?.message || '')
              .toLowerCase()
              .includes('fetch');
          if (!isNetErr) throw err;
        }
      }

      const offlineRes = await verifyOfflineStoreLogin(userIdInput.trim(), passwordInput);
      if (!offlineRes.ok || !offlineRes.store) {
        throw new Error(offlineRes.error || 'Gagal masuk dalam mode offline.');
      }
      setStaffToken('offline-staff');
      setLoggedInStore(offlineRes.store);
      setActiveTab('products');
      setPasswordInput('');
      onStoreAuthenticated?.(offlineRes.store);
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal masuk.');
    } finally {
      setAuthLoading(false);
    }
  };

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setAiLookupResult(null);
    setAiApproved(false);
    setModalNotice(null);
    setFormOpen(true);
  };

  const openEditModal = (p: ProductRecord) => {
    setForm({
      id: p.id,
      categorySlug: p.categorySlug,
      name: p.name,
      brand: p.brand,
      variant: p.variant,
      sizeVolume: p.sizeVolume,
      barcode: p.barcode,
      description: p.description,
      composition: p.composition,
      specifications: p.specifications,
      benefits: p.benefits,
      usageInstructions: p.usageInstructions,
      ageRecommendation: p.ageRecommendation,
      verifiedSource: p.verifiedSource,
      aiVerified: p.aiVerified,
      aiPriceTier: p.aiPriceTier || '',
      competitorPriceNote: p.competitorPriceNote || '',
      primaryPhotoUrl: p.primaryPhotoUrl,
      frontPackagingUrl: p.frontPackagingUrl,
      backPackagingUrl: p.backPackagingUrl,
      storePrice: String(p.storePrice),
      stockQty: String(p.stockQty),
    });
    setAiLookupResult(null);
    setAiApproved(true);
    setModalNotice(null);
    setFormOpen(true);
  };

  const runAILookupWithDraft = async (draft: ProductFormState, triggeredByPhoto = false) => {
    if (!staffToken) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setModalNotice({
        type: 'err',
        text: 'Perangkat sedang offline. Sambungkan internet untuk menggunakan pengisian data AI.',
      });
      return;
    }

    setAiLookupLoading(true);
    setModalNotice(null);
    try {
      const res = await fetch('/api/ai/staff-lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: draft.name,
          brand: draft.brand,
          variant: draft.variant,
          categorySlug: draft.categorySlug,
          barcode: draft.barcode,
          storePrice: Number(draft.storePrice) || 0,
          primaryPhotoUrl: draft.primaryPhotoUrl,
          frontPackagingUrl: draft.frontPackagingUrl,
          backPackagingUrl: draft.backPackagingUrl,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bantuan AI gagal.');
      const lookup = data.lookup as AIStaffLookupResult;
      setAiLookupResult(lookup);
      setAiApproved(true);

      setForm((prev) => ({
        ...prev,
        name: !prev.name.trim() && isRealValue(lookup.name) ? lookup.name : prev.name,
        brand: !prev.brand.trim() && isRealValue(lookup.brand) ? lookup.brand : prev.brand,
        variant: !prev.variant.trim() && isRealValue(lookup.variant) ? lookup.variant : prev.variant,
        sizeVolume: isRealValue(lookup.sizeVolume) ? lookup.sizeVolume : prev.sizeVolume,
        description: isRealValue(lookup.description) ? lookup.description : prev.description,
        composition: isRealValue(lookup.composition) ? lookup.composition : prev.composition,
        specifications: isRealValue(lookup.specifications)
          ? lookup.specifications
          : prev.specifications,
        benefits: isRealValue(lookup.benefits) ? lookup.benefits : prev.benefits,
        usageInstructions: isRealValue(lookup.usageInstructions)
          ? lookup.usageInstructions
          : prev.usageInstructions,
        ageRecommendation: isRealValue(lookup.ageRecommendation)
          ? lookup.ageRecommendation
          : prev.ageRecommendation,
        verifiedSource: isRealValue(lookup.verifiedSourceSummary)
          ? lookup.verifiedSourceSummary
          : prev.verifiedSource,
        primaryPhotoUrl:
          !prev.primaryPhotoUrl && lookup.officialPhotoUrl
            ? lookup.officialPhotoUrl
            : prev.primaryPhotoUrl,
        aiPriceTier: lookup.recommendedPriceTier || prev.aiPriceTier,
        competitorPriceNote: lookup.competitorPriceNote || prev.competitorPriceNote,
        aiVerified: true,
      }));

      setModalNotice({
        type: 'ok',
        text: triggeredByPhoto
          ? 'Foto & data produk berhasil diproses oleh AI! Deskripsi, kandungan bahan, spesifikasi, manfaat, petunjuk penggunaan, usia, sumber, dan kategori harga (Gold/Platinum/Premium) otomatis terisi.'
          : 'Data produk dan klasifikasi tier kompetitor berhasil diisi otomatis oleh Cloudflare Workers AI.',
      });
    } catch (err: any) {
      setModalNotice({
        type: 'err',
        text: err?.message || 'Gagal mencari informasi AI.',
      });
    } finally {
      setAiLookupLoading(false);
    }
  };

  const handleFileUpload = async (
    field: 'primaryPhotoUrl' | 'frontPackagingUrl' | 'backPackagingUrl',
    file?: File
  ) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const nextDraft: ProductFormState = { ...form, [field]: dataUrl };
      setForm(nextDraft);
      // Automatically run Gemini AI when a product or packaging photo is uploaded
      await runAILookupWithDraft(nextDraft, true);
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal mengunggah gambar.' });
    }
  };

  const handleQuickPhotoAIUpdate = async (product: ProductRecord, file?: File) => {
    if (!file || !staffToken) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setBannerMessage({
        type: 'err',
        text: 'Perangkat sedang offline. Sambungkan internet agar AI dapat memperbarui data dari foto.',
      });
      return;
    }

    setQuickUpdatingId(product.id);
    setBannerMessage(null);
    try {
      const photoDataUrl = await compressImageFileToDataUrl(file);

      // Step 1: Gemini AI analyzes uploaded photo + web search for latest info & competitor price tier
      const lookupRes = await fetch('/api/ai/staff-lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: product.name,
          brand: product.brand,
          variant: product.variant,
          categorySlug: product.categorySlug,
          barcode: product.barcode,
          storePrice: product.storePrice,
          primaryPhotoUrl: photoDataUrl,
        }),
      });
      if (lookupRes.status === 401 || lookupRes.status === 403) {
        handleUnauthorized();
        return;
      }
      const lookupData = await lookupRes.json();
      if (!lookupRes.ok) throw new Error(lookupData.error || 'AI gagal membaca foto produk.');
      const lookup = lookupData.lookup as AIStaffLookupResult;

      // Step 2: Persist updated photo + AI-updated fields directly into this store's device storage
      const updatedPayload = {
        id: product.id,
        storeId: loggedInStore?.id ?? product.storeId,
        categorySlug: product.categorySlug,
        name: isRealValue(lookup.name) ? product.name || lookup.name : product.name,
        brand: isRealValue(lookup.brand) ? product.brand || lookup.brand : product.brand,
        variant: product.variant || (isRealValue(lookup.variant) ? lookup.variant : ''),
        sizeVolume: isRealValue(lookup.sizeVolume) ? lookup.sizeVolume : product.sizeVolume,
        barcode: product.barcode,
        description: isRealValue(lookup.description) ? lookup.description : product.description,
        composition: isRealValue(lookup.composition) ? lookup.composition : product.composition,
        specifications: isRealValue(lookup.specifications)
          ? lookup.specifications
          : product.specifications,
        benefits: isRealValue(lookup.benefits) ? lookup.benefits : product.benefits,
        usageInstructions: isRealValue(lookup.usageInstructions)
          ? lookup.usageInstructions
          : product.usageInstructions,
        ageRecommendation: isRealValue(lookup.ageRecommendation)
          ? lookup.ageRecommendation
          : product.ageRecommendation,
        verifiedSource: isRealValue(lookup.verifiedSourceSummary)
          ? lookup.verifiedSourceSummary
          : product.verifiedSource,
        aiVerified: true,
        aiPriceTier: lookup.recommendedPriceTier || product.aiPriceTier || null,
        competitorPriceNote: lookup.competitorPriceNote || product.competitorPriceNote || '',
        primaryPhotoUrl: photoDataUrl,
        frontPackagingUrl: product.frontPackagingUrl,
        backPackagingUrl: product.backPackagingUrl,
        storePrice: product.storePrice,
        stockQty: product.stockQty,
      };
      const localSaved = await upsertDeviceProduct(updatedPayload);

      // Sync to server so external mobile barcode consumers see updated product info
      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        try {
          const putRes = await fetch(`/api/staff/products/${product.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify(updatedPayload),
          });
          if (putRes.status === 404) {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(updatedPayload),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await replaceDeviceProductRecord(localSaved.id, postData.product as ProductRecord);
              }
            }
          }
        } catch {
          // Offline or transient failure: local IndexedDB remains authoritative on device
        }
      }

      setBannerMessage({
        type: 'ok',
        text: `Foto & info terbaru "${product.name}" (fungsi, kandungan bahan, manfaat, tier ${lookup.recommendedPriceTier}) otomatis diperbarui AI dan tersimpan di perangkat toko.`,
      });
      await loadProducts(loggedInStore?.id);
    } catch (err: any) {
      setBannerMessage({
        type: 'err',
        text: err?.message || 'Gagal memperbarui produk dari foto.',
      });
    } finally {
      setQuickUpdatingId(null);
    }
  };

  const handleClassifyTierAI = async () => {
    if (!staffToken) return;
    if (!form.name.trim() || !form.brand.trim()) {
      setModalNotice({
        type: 'err',
        text: 'Isi Nama Produk dan Merek terlebih dahulu agar AI dapat membandingkan harga kompetitor.',
      });
      return;
    }
    setAiTierLoading(true);
    setModalNotice(null);
    try {
      const res = await fetch('/api/ai/classify-tier', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: form.name,
          brand: form.brand,
          categorySlug: form.categorySlug,
          sizeVolume: form.sizeVolume,
          storePrice: Number(form.storePrice) || 0,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Klasifikasi tier AI gagal.');
      const cls = data.classification as {
        recommendedPriceTier: PriceTier;
        competitorPriceNote: string;
      };
      setForm((prev) => ({
        ...prev,
        aiPriceTier: cls.recommendedPriceTier,
        competitorPriceNote: cls.competitorPriceNote,
      }));
      setModalNotice({
        type: 'ok',
        text: `AI mengklasifikasikan produk ini ke kelompok ${cls.recommendedPriceTier} berdasarkan perbandingan harga kompetitor.`,
      });
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal mengklasifikasikan tier harga.' });
    } finally {
      setAiTierLoading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore) return;

    if (aiLookupResult && !aiApproved) {
      setModalNotice({
        type: 'err',
        text: 'Centang kotak persetujuan bahwa Anda telah memeriksa informasi AI sebelum menyimpan.',
      });
      return;
    }

    setSavingProduct(true);
    setModalNotice(null);
    try {
      const isEdit = Boolean(form.id);
      const productPayload = {
        id: form.id,
        storeId: loggedInStore.id,
        categorySlug: form.categorySlug,
        name: form.name,
        brand: form.brand,
        variant: form.variant,
        sizeVolume: form.sizeVolume,
        barcode: form.barcode,
        description: form.description,
        composition: form.composition,
        specifications: form.specifications,
        benefits: form.benefits,
        usageInstructions: form.usageInstructions,
        ageRecommendation: form.ageRecommendation,
        verifiedSource: form.verifiedSource,
        aiVerified: Boolean(aiLookupResult && aiApproved) || form.aiVerified,
        aiPriceTier: form.aiPriceTier || null,
        competitorPriceNote: form.competitorPriceNote,
        primaryPhotoUrl: form.primaryPhotoUrl,
        frontPackagingUrl: form.frontPackagingUrl,
        backPackagingUrl: form.backPackagingUrl,
        storePrice: Number(form.storePrice) || 0,
        stockQty: Number(form.stockQty) || 0,
      };
      const localSaved = await upsertDeviceProduct(productPayload);

      // Sync to server when online so consumers scanning the barcode always see latest data
      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        try {
          if (isEdit && form.id) {
            const putRes = await fetch(`/api/staff/products/${form.id}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(productPayload),
            });
            if (putRes.status === 404) {
              const postRes = await fetch('/api/staff/products', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${staffToken}`,
                },
                body: JSON.stringify(productPayload),
              });
              if (postRes.ok) {
                const postData = await postRes.json();
                if (postData?.product) {
                  await replaceDeviceProductRecord(localSaved.id, postData.product as ProductRecord);
                }
              }
            }
          } else {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(productPayload),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await replaceDeviceProductRecord(localSaved.id, postData.product as ProductRecord);
              }
            }
          }
        } catch {
          // Offline safe: product remains saved in local IndexedDB
        }
      }

      setFormOpen(false);
      setBannerMessage({
        type: 'ok',
        text: isEdit
          ? 'Informasi produk berhasil diperbarui di penyimpanan perangkat dan otomatis tayang di menu Konsumen.'
          : 'Produk baru berhasil ditambahkan ke penyimpanan perangkat dan otomatis tayang di menu Konsumen.',
      });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal menyimpan produk ke perangkat.' });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveInventoryRow = async (productId: number) => {
    if (!loggedInStore) return;
    const entry = inventoryEdits[productId];
    if (!entry) return;
    setInventoryEdits((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], saving: true },
    }));
    try {
      const nextPrice = Number(entry.price) || 0;
      const nextStock = Number(entry.stock) || 0;
      const updated = await updateDeviceProductInventory(
        loggedInStore.id,
        productId,
        nextPrice,
        nextStock
      );
      if (!updated) throw new Error('Produk tidak ditemukan di perangkat.');

      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        try {
          const patchRes = await fetch(`/api/staff/products/${productId}/inventory`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({ storePrice: nextPrice, stockQty: nextStock }),
          });
          if (patchRes.status === 404) {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(updated),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await replaceDeviceProductRecord(updated.id, postData.product as ProductRecord);
              }
            }
          }
        } catch {
          // Offline safe
        }
      }

      setBannerMessage({ type: 'ok', text: `Harga & stok "${updated.name}" diperbarui.` });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal memperbarui stok.' });
    }
  };

  const handleDeleteProduct = async () => {
    if (!loggedInStore || !deleteTarget) return;
    setDeleting(true);
    try {
      const targetId = deleteTarget.id;
      const ok = await deleteDeviceProduct(loggedInStore.id, targetId);
      if (!ok) throw new Error('Produk tidak ditemukan.');

      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        fetch(`/api/staff/products/${targetId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${staffToken}` },
        }).catch(() => {});
      }

      setBannerMessage({ type: 'ok', text: `Produk "${deleteTarget.name}" telah dihapus dari perangkat.` });
      setDeleteTarget(null);
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal menghapus produk.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportBackup = async () => {
    if (!loggedInStore) return;
    setBackupBusy(true);
    try {
      const jsonText = await exportStoreBackupJson(loggedInStore);
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${loggedInStore.userId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBannerMessage({
        type: 'ok',
        text: `File backup data "${loggedInStore.name}" berhasil diunduh.`,
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal mengekspor backup perangkat.' });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportBackup = async (file?: File) => {
    if (!file || !loggedInStore) return;
    setBackupBusy(true);
    try {
      const text = await file.text();
      const res = await importStoreBackupJson(loggedInStore, text);
      await loadProducts(loggedInStore.id);
      onAdsChanged?.();
      setBannerMessage({
        type: 'ok',
        text: `Backup berhasil dipulihkan ke perangkat: ${res.importedProducts} produk & ${res.importedAds} media iklan.`,
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal memulihkan file backup.' });
    } finally {
      setBackupBusy(false);
    }
  };

  // --- AUTH GATE SCREEN (Mockup Panel 6) ---
  if (!staffToken) {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-5">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Halaman Utama
          </button>
        </div>

        <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-md">
          {/* Dark Navy Header matching Mockup Panel 6 */}
          <div className="bg-[#0F2744] text-white px-6 py-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight">
                Panel Pegawai Toko
              </h1>
              <p className="text-xs sm:text-sm text-sky-200 mt-0.5">
                Kelola data produk, harga, stok &amp; iklan toko
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-6">
            <form onSubmit={handleLogin} className="space-y-4">
              {authError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  User ID Toko
                </label>
                <input
                  type="text"
                  value={userIdInput}
                  onChange={(e) => setUserIdInput(e.target.value)}
                  placeholder="Masukkan User ID Toko"
                  autoComplete="off"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password Toko
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Masukkan Password"
                    className="w-full min-h-[48px] pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Tampilkan atau sembunyikan password"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-semibold text-sm cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {authLoading ? 'Memverifikasi...' : 'Masuk'}
              </button>
            </form>

            {/* Fitur untuk Pegawai preview tiles matching Mockup Panel 6 */}
            <div className="pt-4 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-700 mb-3">Fitur untuk Pegawai:</p>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center">
                    <Plus className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Tambah Produk
                  </span>
                </div>
                <div className="rounded-xl bg-sky-50 border border-sky-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-sky-500 text-white flex items-center justify-center">
                    <Tag className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Update Harga
                  </span>
                </div>
                <div className="rounded-xl bg-indigo-50 border border-indigo-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center">
                    <PackageCheck className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Update Stok
                  </span>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                    <Edit3 className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Edit Info &amp; Foto AI
                  </span>
                </div>
                <div className="rounded-xl bg-cyan-50 border border-cyan-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-cyan-600 text-white flex items-center justify-center">
                    <FolderKanban className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Iklan Berbayar
                  </span>
                </div>
                <div className="rounded-xl bg-rose-50 border border-rose-200/80 p-3 flex flex-col items-center text-center gap-1.5">
                  <span className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    Lihat Laporan
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      CATEGORY_MAP[p.categorySlug]?.name.toLowerCase().includes(q)
    );
  });

  const canManageStoreAds = Boolean(loggedInStore?.isAdPackageValid);

  // --- AUTHENTICATED STAFF WORKSPACE ---
  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6">
      {/* Staff Top Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        {loggedInStore && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs sm:text-sm">
            <p className="font-semibold text-slate-900">
              {loggedInStore.name}{' '}
              <span className="font-mono text-slate-500 font-normal">
                (User ID: {loggedInStore.userId})
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-emerald-700 font-medium">
                Paket aktif s/d {formatDateId(loggedInStore.subscriptionEndAt)}
              </p>
              {canManageStoreAds && (
                <span className="text-xs font-semibold text-[#1D63DC] bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-lg">
                  Iklan Toko Aktif s/d {formatDateId(loggedInStore.adEndAt)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'products'
                  ? 'bg-[#1D63DC] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Package className="w-4 h-4" />
              Kelola Produk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'inventory'
                  ? 'bg-[#1D63DC] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Wallet className="w-4 h-4" />
              Harga &amp; Stok Toko
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'dashboard'
                  ? 'bg-[#1D63DC] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Dashboard Pemilik Toko
            </button>

            {canManageStoreAds && (
              <button
                type="button"
                onClick={() => setActiveTab('ads')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  activeTab === 'ads'
                    ? 'bg-[#1D63DC] text-white'
                    : 'bg-sky-50 border border-sky-200 text-[#0F4C81] hover:bg-sky-100'
                }`}
              >
                <Film className="w-4 h-4" />
                Iklan Berbayar
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('background')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'background'
                  ? 'bg-[#1D63DC] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Paintbrush className="w-4 h-4" />
              Customize Background
            </button>
          </div>

          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              type="button"
              onClick={() => {
                setStaffToken(null);
                setLoggedInStore(null);
                setUserIdInput('');
                setPasswordInput('');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Keluar Pegawai
            </button>
          </div>
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between gap-3 ${
            bannerMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: KELOLA PRODUK */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          {/* Per-Device Storage & Backup Info Bar */}
          {loggedInStore && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#1D63DC] flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Penyimpanan Lokal Perangkat · {loggedInStore.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Semua produk, foto, stok, laporan &amp; iklan toko tersimpan langsung di
                    perangkat ini ({storageSummary?.productCount ?? products.length} produk
                    {storageSummary
                      ? ` · ${storageSummary.videoCount} video · ${storageSummary.bannerCount} banner · Terpakai ${storageSummary.usedMB} MB`
                      : ''}
                    ), tanpa perlu sewa server penyimpanan terpisah.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={handleExportBackup}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  Simpan Backup
                </button>
                <label className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-[#0F4C81] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pulihkan Backup
                  <input
                    type="file"
                    accept="application/json,.json"
                    disabled={backupBusy}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleImportBackup(f);
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter nama produk, merek, kategori, atau barcode..."
              className="w-full sm:w-96 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
            />
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk Baru
            </button>
          </div>

          <div className="rounded-2xl bg-sky-50/80 border border-sky-200 px-4 py-3 text-xs sm:text-sm text-slate-700 flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#1D63DC] shrink-0" />
            <span>
              <strong>Update Cepat dengan Foto:</strong> Klik <strong>Update Foto + AI</strong> pada
              kartu produk mana saja. Cloudflare Workers AI otomatis memperbarui fungsi, kandungan bahan,
              spesifikasi, sumber resmi, dan kelompok harga (Gold/Platinum/Premium) ke menu Konsumen.
            </span>
          </div>

          {loadingProducts ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              Memuat data produk...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
              {filteredProducts.map((p) => {
                const isQuickUpdating = quickUpdatingId === p.id;
                const tier = p.priceTier || p.aiPriceTier || 'PLATINUM';

                return (
                  <article
                    key={p.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
                  >
                    <div className="p-5 flex gap-4">
                      <ProductVisual
                        categorySlug={p.categorySlug}
                        photoUrl={p.primaryPhotoUrl}
                        alt={p.name}
                        className="w-24 h-24 rounded-xl shrink-0 border border-slate-100"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-slate-500 truncate">
                            {CATEGORY_MAP[p.categorySlug]?.name} · {p.brand}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 shrink-0">
                            <TierBadgeIcon tier={tier} className="w-3.5 h-3.5" />
                            {TIER_LABELS[tier].label}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-slate-900 text-base leading-snug mt-0.5">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {p.variant || 'Standar'} · {p.sizeVolume || '-'}
                        </p>
                        <p className="font-mono font-bold text-[#0F4C81] tabular-nums mt-2">
                          {formatRupiah(p.storePrice)} · Stok {p.stockQty}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <label
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0F4C81] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isQuickUpdating ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        {isQuickUpdating ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            AI Update...
                          </>
                        ) : (
                          <>
                            <Camera className="w-3.5 h-3.5" />
                            Update Foto + AI
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={isQuickUpdating}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleQuickPhotoAIUpdate(p, f);
                          }}
                        />
                      </label>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: KELOLA HARGA & STOK */}
      {activeTab === 'inventory' && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Kelola Harga &amp; Stok Resmi Toko
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Harga dan jumlah stok sepenuhnya mengikuti data fisik toko, bukan pencarian internet.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Harga Toko (Rp)</th>
                  <th className="py-3 px-4">Jumlah Stok</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const edit = inventoryEdits[p.id] || {
                    price: String(p.storePrice),
                    stock: String(p.stockQty),
                  };
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.brand} · {p.sizeVolume}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {CATEGORY_MAP[p.categorySlug]?.name}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          value={edit.price}
                          onChange={(e) =>
                            setInventoryEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, price: e.target.value },
                            }))
                          }
                          className="w-36 min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-slate-900 tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          value={edit.stock}
                          onChange={(e) =>
                            setInventoryEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, stock: e.target.value },
                            }))
                          }
                          className="w-24 min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-slate-900 tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={edit.saving}
                          onClick={() => handleSaveInventoryRow(p.id)}
                          className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {edit.saving ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: DASHBOARD PEMILIK TOKO */}
      {activeTab === 'dashboard' && loggedInStore && (
        <OwnerDashboardView storeId={loggedInStore.id} staffToken={staffToken || ''} />
      )}

      {/* TAB 4: IKLAN BERBAYAR TOKO (10 VIDEO MAKS 60 DETIK + 10 BANNER GAMBAR) */}
      {activeTab === 'ads' && canManageStoreAds && loggedInStore && (
        <VideoAdsManager
          title="Iklan Berbayar Toko (10 Video Maks. 60 Detik & 10 Banner Gambar)"
          subtitle="Semua video dan banner gambar tersimpan langsung di perangkat toko ini. Video (16:9 suara otomatis) tayang di atas & bawah hero beranda, sedangkan banner tampil di bagian paling bawah beranda."
          storageMode="device"
          storeId={loggedInStore.id}
          authToken={staffToken || ''}
          onAdsChanged={() => {
            loadProducts(loggedInStore.id);
            onAdsChanged?.();
          }}
        />
      )}

      {/* TAB 5: CUSTOMIZE BACKGROUND */}
      {activeTab === 'background' && loggedInStore && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Customize Background Aplikasi
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Upload gambar untuk mengganti latar belakang seluruh halaman aplikasi ({loggedInStore.name}).
                Gambar tersimpan langsung di perangkat toko ini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label
                className={`min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer ${
                  savingBackground ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>{savingBackground ? 'Memproses...' : 'Upload Gambar Background'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={savingBackground}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setSavingBackground(true);
                    setBannerMessage(null);
                    try {
                      const dataUrl = await compressBackgroundToDataUrl(file);
                      await saveDeviceCustomBackground(loggedInStore.id, dataUrl);
                      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
                        fetch('/api/staff/background', {
                          method: 'PUT',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${staffToken}`,
                          },
                          body: JSON.stringify({ backgroundUrl: dataUrl }),
                        }).catch(() => {});
                      }
                      setCustomBackgroundUrl(dataUrl);
                      onBackgroundChanged?.(dataUrl);
                      setBannerMessage({
                        type: 'ok',
                        text: 'Background aplikasi berhasil diperbarui untuk semua halaman.',
                      });
                    } catch (err: any) {
                      setBannerMessage({
                        type: 'err',
                        text: err?.message || 'Gagal mengunggah gambar background.',
                      });
                    } finally {
                      setSavingBackground(false);
                    }
                  }}
                />
              </label>

              {customBackgroundUrl && (
                <button
                  type="button"
                  disabled={savingBackground}
                  onClick={async () => {
                    setSavingBackground(true);
                    setBannerMessage(null);
                    try {
                      await clearDeviceCustomBackground(loggedInStore.id);
                      if (staffToken && staffToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
                        fetch('/api/staff/background', {
                          method: 'DELETE',
                          headers: { Authorization: `Bearer ${staffToken}` },
                        }).catch(() => {});
                      }
                      setCustomBackgroundUrl('');
                      onBackgroundChanged?.('');
                      setBannerMessage({
                        type: 'ok',
                        text: 'Background dikembalikan ke tampilan default aplikasi.',
                      });
                    } finally {
                      setSavingBackground(false);
                    }
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Default</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">Pratinjau Background Saat Ini</p>
            <div className="relative w-full aspect-[16/9] max-h-[380px] rounded-2xl border border-slate-200 overflow-hidden bg-[#F6F9FC] flex items-center justify-center">
              {customBackgroundUrl ? (
                <>
                  <img
                    src={customBackgroundUrl}
                    alt="Pratinjau background aplikasi toko"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-white/55 flex items-center justify-center p-6">
                    <div className="bg-white/95 rounded-2xl border border-slate-200 px-6 py-4 text-center shadow-sm max-w-sm">
                      <p className="font-display font-bold text-slate-900">
                        Background Kustom Aktif
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        Gambar ini otomatis tampil di beranda, katalog, perbandingan, checkout, penilaian, dan portal pegawai.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                (() => {
                  const activeHoliday = getActiveIndonesianHolidayTheme();
                  return (
                    <>
                      <img
                        src={babyBackdropImg}
                        alt="Pratinjau background tema produk bayi beranimasi"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-90 animate-baby-backdrop"
                      />
                      <div className="absolute inset-0 bg-white/45 flex items-center justify-center p-6">
                        <div className="bg-white/92 backdrop-blur-sm rounded-2xl border border-sky-200 px-6 py-4 text-center shadow-sm max-w-md space-y-1.5">
                          <p className="font-display font-bold text-slate-900">
                            {activeHoliday
                              ? `Tema Hari Besar Aktif: ${activeHoliday.name}`
                              : 'Tema Produk Bayi Beranimasi (Default Aktif)'}
                          </p>
                          <p className="text-xs sm:text-sm text-slate-600">
                            {activeHoliday
                              ? `Aktif otomatis selama 3 hari (${formatIndonesianDateLabel(
                                  activeHoliday.startDateStr
                                )} – ${formatIndonesianDateLabel(
                                  activeHoliday.endDateStr
                                )}), lalu kembali otomatis ke tema default produk bayi.`
                              : 'Otomatis berganti selama 3 hari mengikuti kalender Hari Besar Indonesia (Kemerdekaan 17 Agt, Natal, Hari Buruh, Idul Fitri, dll.), lalu kembali ke tema default.'}
                          </p>
                        </div>
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          </div>
        </section>
      )}

      {/* ADD / EDIT PRODUCT MODAL + GEMINI AI ASSISTANT */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-xl">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {form.id ? 'Edit Data Produk' : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-6">
              {modalNotice && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs sm:text-sm ${
                    modalNotice.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {modalNotice.text}
                </div>
              )}

              {/* Layer 3 First or Prominent: Photos + Auto AI Read */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Unggah Foto Produk / Kemasan (Otomatis Dilengkapi AI)
                  </h3>
                  <span className="text-xs text-[#1D63DC] font-medium">
                    Unggah foto langsung mengisi deskripsi, bahan, spesifikasi &amp; tier harga
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(
                    [
                      { key: 'primaryPhotoUrl', label: 'Foto Utama Produk' },
                      { key: 'frontPackagingUrl', label: 'Kemasan Depan (Opsional)' },
                      { key: 'backPackagingUrl', label: 'Kemasan Belakang (Komposisi)' },
                    ] as const
                  ).map((slot) => (
                    <div
                      key={slot.key}
                      className="rounded-2xl border border-slate-200 p-3 space-y-2 bg-slate-50/60"
                    >
                      <p className="text-xs font-semibold text-slate-700">{slot.label}</p>
                      {form[slot.key] ? (
                        <img
                          src={form[slot.key]}
                          alt={slot.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-28 object-cover rounded-xl border border-slate-200 bg-white"
                        />
                      ) : (
                        <div className="w-full h-28 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 bg-white">
                          Belum ada foto
                        </div>
                      )}
                      <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Unggah Foto + Isi AI
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleFileUpload(slot.key, f);
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Layer 1: Main Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Produk *
                  </label>
                  <select
                    value={form.categorySlug}
                    onChange={(e) =>
                      setForm({ ...form, categorySlug: e.target.value as CategorySlug })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Produk *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Lactogen 1 Happynutri"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Merek *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Contoh: Nestle"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Varian
                  </label>
                  <input
                    type="text"
                    value={form.variant}
                    onChange={(e) => setForm({ ...form, variant: e.target.value })}
                    placeholder="Contoh: Tahap 1 / Size M"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ukuran / Isi
                  </label>
                  <input
                    type="text"
                    value={form.sizeVolume}
                    onChange={(e) => setForm({ ...form, sizeVolume: e.target.value })}
                    placeholder="Contoh: 750 g / 150 ml"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Barcode (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    placeholder="Contoh: 8992696410121"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Layer 4: Store Price, Stock & AI Competitor Tier */}
              <div className="bg-[#F8FBFE] rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Harga Jual Toko (Rp) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.storePrice}
                      onChange={(e) => setForm({ ...form, storePrice: e.target.value })}
                      placeholder="118000"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jumlah Stok Toko *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.stockQty}
                      onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                      placeholder="10"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tier Harga Kompetitor (AI)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={form.aiPriceTier}
                        onChange={(e) =>
                          setForm({ ...form, aiPriceTier: e.target.value as PriceTier | '' })
                        }
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="">Otomatis</option>
                        <option value="GOLD">Gold (Paling Murah / Ekonomis)</option>
                        <option value="PLATINUM">Platinum (Menengah)</option>
                        <option value="PREMIUM">Premium (Tertinggi / Flagship)</option>
                      </select>
                      <button
                        type="button"
                        disabled={aiTierLoading}
                        onClick={handleClassifyTierAI}
                        title="Cek klasifikasi Gold/Platinum/Premium dibanding harga kompetitor dengan Cloudflare Workers AI"
                        className="min-h-[44px] px-3 rounded-xl bg-white border border-sky-200 hover:bg-sky-50 text-[#1D63DC] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        {aiTierLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        Cek AI
                      </button>
                    </div>
                  </div>
                </div>

                {form.competitorPriceNote && (
                  <p className="text-xs text-slate-700 bg-white border border-sky-100 rounded-xl px-3 py-2 flex items-center gap-2">
                    <TierBadgeIcon
                      tier={(form.aiPriceTier || 'PLATINUM') as PriceTier}
                      className="w-4 h-4 shrink-0"
                    />
                    <span>
                      <strong>Analisis Harga Kompetitor AI:</strong> {form.competitorPriceNote}
                    </span>
                  </p>
                )}
              </div>

              {/* C.3 BANTUAN AI UNTUK DATA PRODUK */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#1D63DC]" />
                      Bantuan Cloudflare Workers AI untuk Data Produk
                    </h3>
                    <p className="text-xs text-slate-700 mt-0.5">
                      Otomatis mengisi deskripsi singkat, komposisi bahan, spesifikasi, manfaat
                      utama, petunjuk penggunaan, usia pengguna, sumber terpercaya, dan kelompok
                      harga Gold/Platinum/Premium.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={aiLookupLoading}
                    onClick={() => runAILookupWithDraft(form, false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {aiLookupLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Workers AI Menganalisis...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Cari Info Produk dengan AI
                      </>
                    )}
                  </button>
                </div>

                {aiLookupResult && (
                  <div className="bg-white rounded-xl border border-sky-200 p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">
                        Hasil Bantuan Cloudflare Workers AI telah diisikan ke semua kolom di bawah.
                      </p>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg">
                        <TierBadgeIcon
                          tier={aiLookupResult.recommendedPriceTier}
                          className="w-3.5 h-3.5"
                        />
                        Tier Kompetitor: {TIER_LABELS[aiLookupResult.recommendedPriceTier].label}
                      </span>
                    </div>
                    <p className="text-slate-600">{aiLookupResult.missingFieldsNote}</p>

                    {aiLookupResult.groundingUrls.length > 0 && (
                      <div>
                        <p className="font-semibold text-slate-700 mb-1">Sumber Referensi Web:</p>
                        <ul className="space-y-1">
                          {aiLookupResult.groundingUrls.slice(0, 4).map((g, idx) => (
                            <li key={idx}>
                              <a
                                href={g.uri}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#1D63DC] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                {g.title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <label className="flex items-start gap-2.5 pt-2 border-t border-slate-100 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aiApproved}
                        onChange={(e) => setAiApproved(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#1D63DC]"
                      />
                      <span className="font-semibold text-slate-900">
                        Saya sudah memeriksa kesesuaian data AI dengan kemasan/sumber resmi dan
                        menyetujui penyimpanan data ini.
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {/* Layer 2: Specs & Verified Info (Auto-filled by Gemini AI) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deskripsi Singkat Produk
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Komposisi / Bahan
                  </label>
                  <textarea
                    rows={2}
                    value={form.composition}
                    onChange={(e) => setForm({ ...form, composition: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Spesifikasi Produk
                  </label>
                  <textarea
                    rows={2}
                    value={form.specifications}
                    onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Manfaat Utama
                  </label>
                  <textarea
                    rows={2}
                    value={form.benefits}
                    onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Petunjuk Penggunaan
                  </label>
                  <textarea
                    rows={2}
                    value={form.usageInstructions}
                    onChange={(e) => setForm({ ...form, usageInstructions: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rekomendasi Usia Penggunaan
                    </label>
                    <input
                      type="text"
                      value={form.ageRecommendation}
                      onChange={(e) => setForm({ ...form, ageRecommendation: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sumber Informasi Terpercaya
                    </label>
                    <input
                      type="text"
                      value={form.verifiedSource}
                      onChange={(e) => setForm({ ...form, verifiedSource: e.target.value })}
                      placeholder="Contoh: Kemasan Resmi / BPOM"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Hapus Produk Ini?
            </h3>
            <p className="text-sm text-slate-600">
              Produk <strong>{deleteTarget.name}</strong> ({deleteTarget.brand}) akan dihapus
              permanen dari katalog, spesifikasi, foto, dan stok toko.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteProduct}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
