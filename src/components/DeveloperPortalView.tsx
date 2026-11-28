import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Edit3,
  Film,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import {
  AD_SUBSCRIPTION_PLANS,
  formatDateId,
  SUBSCRIPTION_PLANS,
} from '../constants/categories';
import type { StoreAdminRecord, SubscriptionPlanId } from '../types';
import { VideoAdsManager } from './VideoAdsManager';

interface DeveloperPortalViewProps {
  onBackHome: () => void;
  onStoresChanged: () => void;
  onAdsChanged?: () => void;
}

type DevTab = 'pelanggan' | 'berlangganan' | 'berhenti' | 'iklan' | 'hapus';
type PostPlanStep = 'form' | 'plan' | 'ads_prompt' | 'ads_store_plan';

function formatAdStatus(store: StoreAdminRecord): string {
  if (store.adMode === 'store' && store.isAdPackageValid) {
    const planLabel =
      AD_SUBSCRIPTION_PLANS.find((p) => p.id === store.adPlan)?.label || 'Aktif';
    return `Iklan Toko (${planLabel}) s/d ${formatDateId(store.adEndAt)}`;
  }
  if (store.adMode === 'store' && !store.isAdPackageValid) {
    return 'Paket Iklan Toko Habis';
  }
  if (store.adMode === 'developer') {
    return 'Iklan Pengembang Aktif';
  }
  return 'Belum Diatur';
}

export const DeveloperPortalView: React.FC<DeveloperPortalViewProps> = ({
  onBackHome,
  onStoresChanged,
  onAdsChanged,
}) => {
  // In-memory developer token only
  const [devToken, setDevToken] = useState<string | null>(null);
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<DevTab>('pelanggan');
  const [stores, setStores] = useState<StoreAdminRecord[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Register New Store Flow (Form -> Subscription Plan -> Paid Ads Prompt -> Iklan Toko / Iklan Pengembang)
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regUserId, setRegUserId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regStep, setRegStep] = useState<PostPlanStep>('form');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regCreatedStore, setRegCreatedStore] = useState<StoreAdminRecord | null>(null);

  // Renew Expired/Stopped Store Flow (Pre-filled Form -> Subscription Plan -> Paid Ads Prompt -> Iklan Toko / Pengembang)
  const [renewTarget, setRenewTarget] = useState<StoreAdminRecord | null>(null);
  const [renewName, setRenewName] = useState('');
  const [renewUserId, setRenewUserId] = useState('');
  const [renewPassword, setRenewPassword] = useState('');
  const [renewStep, setRenewStep] = useState<PostPlanStep>('form');
  const [renewSubmitting, setRenewSubmitting] = useState(false);

  // Store Ad Config Modal inside Iklan Berbayar tab
  const [adConfigTarget, setAdConfigTarget] = useState<StoreAdminRecord | null>(null);
  const [adSaving, setAdSaving] = useState(false);

  // Edit Store Modal
  const [editTarget, setEditTarget] = useState<StoreAdminRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editUserId, setEditUserId] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Delete Consumer/Store Search & Confirmation
  const [deleteSearch, setDeleteSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StoreAdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStores = useCallback(async (token: string) => {
    setLoadingStores(true);
    try {
      const res = await fetch('/api/dev/stores', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setDevToken(null);
        setAuthError('Sesi Pengembang telah berakhir. Silakan masuk kembali.');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar toko.');
      setStores(data.stores || []);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memuat daftar toko.' });
    } finally {
      setLoadingStores(false);
    }
  }, []);

  useEffect(() => {
    if (devToken) {
      loadStores(devToken);
    }
  }, [devToken, loadStores]);

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!devPasswordInput.trim()) {
      setAuthError('Masukkan password pengembang.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/dev/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: devPasswordInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password pengembang salah.');
      setDevToken(data.token);
      setDevPasswordInput('');
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal masuk.');
    } finally {
      setAuthLoading(false);
    }
  };

  // --- REGISTER STORE HANDLERS ---
  const handleOpenRegister = () => {
    setRegName('');
    setRegUserId('');
    setRegPassword('');
    setRegCreatedStore(null);
    setRegStep('form');
    setShowRegisterForm(true);
    setNotice(null);
  };

  const handleProceedToRegisterPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regUserId.trim() || regPassword.trim().length < 4) {
      setNotice({
        type: 'err',
        text: 'Nama toko, User ID toko, dan password pegawai (minimal 4 karakter) wajib diisi.',
      });
      return;
    }
    setNotice(null);
    setRegStep('plan');
  };

  const handleConfirmRegisterPlan = async (planId: SubscriptionPlanId) => {
    if (!devToken) return;
    setRegSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/dev/stores/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({
          name: regName.trim(),
          userId: regUserId.trim(),
          staffPassword: regPassword.trim(),
          planId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mendaftarkan toko.');
      setRegCreatedStore(data.store);
      setRegStep('ads_prompt');
      setNotice({
        type: 'ok',
        text: `Toko "${data.store.name}" berhasil didaftarkan dan aktif! Silakan lanjutkan memilih menu Iklan Berbayar.`,
      });
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal mendaftarkan toko.' });
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleAssignAdPlan = async (
    targetStore: StoreAdminRecord,
    mode: 'store' | 'developer',
    planId?: SubscriptionPlanId,
    origin: 'register' | 'renew' | 'modal' = 'register',
    stayOnCurrentTab = false
  ) => {
    if (!devToken) return;
    setAdSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/dev/stores/${targetStore.id}/ad-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({ mode, planId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan paket iklan.');

      if (origin === 'register') {
        setShowRegisterForm(false);
        setRegCreatedStore(null);
      } else if (origin === 'renew') {
        setRenewTarget(null);
      } else {
        setAdConfigTarget(null);
      }

      if (mode === 'store') {
        const planLabel =
          AD_SUBSCRIPTION_PLANS.find((p) => p.id === planId)?.label || 'Aktif';
        setNotice({
          type: 'ok',
          text: `Paket Iklan Toko (${planLabel}) untuk "${data.store.name}" aktif! Menu Iklan Berbayar (10 Video + 10 Banner Gambar) otomatis muncul di portal Pegawai Toko tersebut.`,
        });
      } else {
        setNotice({
          type: 'ok',
          text: stayOnCurrentTab
            ? `Toko "${data.store.name}" aktif dan fitur Iklan Pengembang otomatis diaktifkan.`
            : `Mode Iklan Pengembang diaktifkan untuk "${data.store.name}". Silakan unggah hingga 10 video & 10 banner gambar pengembang di bawah ini.`,
        });
        if (!stayOnCurrentTab) {
          setActiveTab('iklan');
        }
      }

      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal mengatur iklan berbayar.' });
    } finally {
      setAdSaving(false);
    }
  };

  // --- RENEW STOPPED STORE HANDLERS ---
  const handleStartRenewStore = (store: StoreAdminRecord) => {
    setRenewTarget(store);
    setRenewName(store.name);
    setRenewUserId(store.userId);
    setRenewPassword('');
    setRenewStep('form');
    setNotice(null);
  };

  const handleProceedToRenewPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewName.trim() || !renewUserId.trim()) {
      setNotice({ type: 'err', text: 'Nama toko dan User ID toko wajib diisi.' });
      return;
    }
    if (renewPassword.trim() && renewPassword.trim().length < 4) {
      setNotice({ type: 'err', text: 'Password pegawai baru minimal 4 karakter.' });
      return;
    }
    setNotice(null);
    setRenewStep('plan');
  };

  const handleConfirmRenewPlan = async (planId: SubscriptionPlanId) => {
    if (!devToken || !renewTarget) return;
    setRenewSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/dev/stores/${renewTarget.id}/renew`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({
          name: renewName.trim(),
          userId: renewUserId.trim(),
          newStaffPassword: renewPassword.trim() || undefined,
          planId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperpanjang berlangganan.');
      setRenewTarget(data.store);
      setRenewStep('ads_prompt');
      setNotice({
        type: 'ok',
        text: `Langganan "${data.store.name}" berhasil diperpanjang! Pilih opsi Iklan Berbayar di bawah atau lewati.`,
      });
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memperpanjang langganan.' });
    } finally {
      setRenewSubmitting(false);
    }
  };

  // --- EDIT / TOGGLE / EXPIRE STORE HANDLERS ---
  const openEditModal = (store: StoreAdminRecord) => {
    setEditTarget(store);
    setEditName(store.name);
    setEditUserId(store.userId);
    setEditNewPassword('');
  };

  const handleSaveEditStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devToken || !editTarget) return;
    setEditSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/dev/stores/${editTarget.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({
          name: editName.trim(),
          userId: editUserId.trim(),
          newStaffPassword: editNewPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui toko.');
      setEditTarget(null);
      setNotice({ type: 'ok', text: `Data toko "${data.store.name}" berhasil diperbarui.` });
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal memperbarui data toko.' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleActive = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      const res = await fetch(`/api/dev/stores/${store.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({ isActive: !store.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status toko.');
      setNotice({
        type: 'ok',
        text: data.store.isActive
          ? `Toko "${data.store.name}" diaktifkan kembali.`
          : `Toko "${data.store.name}" dinonaktifkan (tidak dapat diakses sampai diaktifkan).`,
      });
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal mengubah status toko.' });
    }
  };

  const handleStopSubscription = async (store: StoreAdminRecord) => {
    if (!devToken) return;
    try {
      const res = await fetch(`/api/dev/stores/${store.id}/expire`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${devToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghentikan paket langganan.');
      setNotice({
        type: 'ok',
        text: `Masa paket "${data.store.name}" dihentikan dan dipindahkan ke daftar Toko Berhenti Berlangganan.`,
      });
      await loadStores(devToken);
      onStoresChanged();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal menghentikan langganan.' });
    }
  };

  // --- PERMANENT DELETE ---
  const handleConfirmDeleteStore = async () => {
    if (!devToken || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/dev/stores/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${devToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus toko.');
      setNotice({
        type: 'ok',
        text: `Seluruh data "${deleteTarget.name}" telah dihapus permanen dari penyimpanan.`,
      });
      setDeleteTarget(null);
      await loadStores(devToken);
      onStoresChanged();
      onAdsChanged?.();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Gagal menghapus permanen.' });
    } finally {
      setDeleting(false);
    }
  };

  // Helper renderer for "Iklan Berbayar" 2-option & 3-package choice inside Register/Renew/Modal
  const renderPaidAdsStep = (
    targetStore: StoreAdminRecord,
    step: 'ads_prompt' | 'ads_store_plan',
    setStep: (s: PostPlanStep) => void,
    origin: 'register' | 'renew',
    onSkip: () => void
  ) => (
    <div className="space-y-4">
      {step === 'ads_prompt' ? (
        <>
          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4">
            <h4 className="font-display font-bold text-slate-900 text-base flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#1D63DC]" />
              Menu Iklan Berbayar untuk &ldquo;{targetStore.name}&rdquo;
            </h4>
            <p className="text-xs sm:text-sm text-slate-700 mt-1">
              Pilih jenis iklan video yang akan tampil di bagian atas &amp; bawah halaman utama
              aplikasi (menggantikan gambar bayi):
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={adSaving}
              onClick={() => setStep('ads_store_plan')}
              className="text-left p-5 rounded-2xl border-2 border-sky-200 hover:border-[#1D63DC] bg-white hover:bg-sky-50/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-lg text-[#0F4C81]">Iklan Toko</span>
                <Store className="w-5 h-5 text-[#1D63DC]" />
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Pilih paket iklan toko (3, 6, atau 12 bulan). Setelah dipilih, menu{' '}
                <strong>Iklan Berbayar</strong> (10 video + 10 banner gambar) otomatis muncul di
                portal Pegawai Toko.
              </p>
              <span className="inline-block text-xs font-semibold text-[#1D63DC] pt-1">
                Pilih Paket Iklan Toko →
              </span>
            </button>

            <button
              type="button"
              disabled={adSaving}
              onClick={() => handleAssignAdPlan(targetStore, 'developer', undefined, origin)}
              className="text-left p-5 rounded-2xl border-2 border-slate-200 hover:border-slate-900 bg-white hover:bg-slate-50 transition-all cursor-pointer space-y-2 disabled:opacity-60"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-lg text-slate-900">
                  Iklan Pengembang
                </span>
                <Film className="w-5 h-5 text-slate-800" />
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Pengembang mengelola langsung hingga 10 video (maks. 60 dtk) &amp; 10 banner gambar
                iklan yang tayang otomatis di beranda toko.
              </p>
              <span className="inline-block text-xs font-semibold text-slate-900 pt-1">
                Buka Upload Iklan Pengembang →
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Jika dilewati, fitur <strong>Iklan Pengembang</strong> otomatis diaktifkan untuk toko
              ini.
            </p>
            <button
              type="button"
              disabled={adSaving}
              onClick={onSkip}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {adSaving ? 'Mengaktifkan...' : 'Lewati (Tanpa Paket Iklan)'}
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {AD_SUBSCRIPTION_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                disabled={adSaving}
                onClick={() => handleAssignAdPlan(targetStore, 'store', plan.id, origin)}
                className="text-left p-5 rounded-2xl border border-slate-200 hover:border-[#1D63DC] hover:bg-sky-50/50 transition-all cursor-pointer flex flex-col justify-between min-h-[136px] disabled:opacity-60"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-bold text-slate-900 text-lg">
                    Iklan Toko · {plan.label}
                  </span>
                  <CreditCard className="w-5 h-5 text-[#1D63DC]" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-[#0F4C81] tabular-nums">
                    {plan.priceLabel}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Aktifkan fitur 10 video di menu Pegawai Toko ({plan.months} bln)
                  </p>
                </div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStep('ads_prompt')}
            className="text-sm text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            ← Kembali ke Pilihan Iklan Toko / Pengembang
          </button>
        </div>
      )}
    </div>
  );

  // --- PASSWORD GATE SCREEN ---
  if (!devToken) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </button>
        </div>

        <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mb-5">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-1.5">
            Akses Pengembang
          </h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Area ini terkunci khusus Pemilik Aplikasi untuk mendaftarkan toko pelanggan, mengatur
            paket langganan, iklan berbayar, serta mengelola akses seluruh toko.
          </p>

          {authError && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleDevLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password Pengembang
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder="Masukkan password pengembang..."
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-mono"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
            >
              {authLoading ? 'Memverifikasi...' : 'Buka Panel Pengembang'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  const activeSubscribers = stores.filter((s) => s.isSubscriptionValid);
  const stoppedSubscribers = stores.filter((s) => !s.isSubscriptionValid);
  const matchingDeleteStores = stores.filter((s) => {
    if (!deleteSearch.trim()) return true;
    const q = deleteSearch.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.userId.toLowerCase().includes(q);
  });

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1D63DC]" />
            Panel Pengembang &amp; Pemilik Aplikasi
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Kelola database toko pelanggan, paket berlangganan, iklan berbayar, dan perpanjangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Beranda
          </button>
          <button
            type="button"
            onClick={() => setDevToken(null)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Kunci Pengembang
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab('pelanggan');
            setRenewTarget(null);
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'pelanggan'
              ? 'bg-[#1D63DC] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Store className="w-4 h-4" />
          Pelanggan ({stores.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('berlangganan');
            setRenewTarget(null);
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'berlangganan'
              ? 'bg-[#1D63DC] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Toko Berlangganan ({activeSubscribers.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('berhenti');
            setRenewTarget(null);
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'berhenti'
              ? 'bg-[#1D63DC] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          Toko Berhenti Berlangganan ({stoppedSubscribers.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('iklan');
            setRenewTarget(null);
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'iklan'
              ? 'bg-[#1D63DC] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Iklan Berbayar
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('hapus');
            setRenewTarget(null);
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'hapus'
              ? 'bg-red-600 text-white'
              : 'text-red-700 hover:bg-red-50'
          }`}
        >
          <UserX className="w-4 h-4" />
          Hapus Konsumen
        </button>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: MENU PELANGGAN & REGISTER TOKO */}
      {activeTab === 'pelanggan' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Database Toko Pelanggan
              </h2>
              <p className="text-sm text-slate-600">
                Setiap toko memiliki nama toko, user ID pegawai, dan penyimpanan data yang
                sepenuhnya terpisah.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenRegister}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Register Toko
            </button>
          </div>

          {/* Register Toko Inline Form / Plan Selector / Paid Ads Step */}
          {showRegisterForm && (
            <div className="bg-white rounded-3xl border border-sky-200 p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {regStep === 'form'
                      ? 'Register Toko Pelanggan Baru'
                      : regStep === 'plan'
                        ? 'Pilih Paket Berlangganan Toko'
                        : regStep === 'ads_prompt'
                          ? 'Iklan Berbayar (Opsional)'
                          : 'Pilih Paket Iklan Toko'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {regStep === 'form'
                      ? 'Isi data toko berikut. User ID dan password ini otomatis digunakan saat pegawai masuk di menu Pegawai Toko.'
                      : regStep === 'plan'
                        ? `Pilih durasi paket untuk mengaktifkan "${regName}" secara otomatis.`
                        : 'Pilih Iklan Toko atau Iklan Pengembang untuk menayangkan video promosi di halaman beranda.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegisterForm(false)}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {regStep === 'form' && (
                <form onSubmit={handleProceedToRegisterPlan} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Toko *
                      </label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Contoh: Toko Bayi Ceria"
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        User ID Toko *
                      </label>
                      <input
                        type="text"
                        required
                        value={regUserId}
                        onChange={(e) => setRegUserId(e.target.value)}
                        placeholder="Contoh: ceria01"
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Password Menu Pegawai Toko *
                      </label>
                      <input
                        type="text"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 4 karakter"
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowRegisterForm(false)}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-sm font-semibold cursor-pointer"
                    >
                      Daftarkan
                    </button>
                  </div>
                </form>
              )}

              {regStep === 'plan' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {SUBSCRIPTION_PLANS.map((plan) => (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={regSubmitting}
                        onClick={() => handleConfirmRegisterPlan(plan.id)}
                        className="text-left p-5 rounded-2xl border border-slate-200 hover:border-[#1D63DC] hover:bg-sky-50/50 transition-all cursor-pointer flex flex-col justify-between min-h-[136px] disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display font-bold text-slate-900 text-lg">
                            {plan.label}
                          </span>
                          <CreditCard className="w-5 h-5 text-[#1D63DC]" />
                        </div>
                        <div>
                          <p className="font-mono text-2xl font-bold text-[#0F4C81] tabular-nums">
                            {plan.priceLabel}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            Klik untuk aktifkan {regName} ({plan.months} bulan)
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setRegStep('form')}
                      className="text-sm text-slate-600 hover:text-slate-900 underline cursor-pointer"
                    >
                      ← Ubah Data Register
                    </button>
                  </div>
                </div>
              )}

              {(regStep === 'ads_prompt' || regStep === 'ads_store_plan') &&
                regCreatedStore &&
                renderPaidAdsStep(regCreatedStore, regStep, setRegStep, 'register', () => {
                  handleAssignAdPlan(regCreatedStore, 'developer', undefined, 'register', true);
                })}
            </div>
          )}

          {/* All Registered Stores Table (NO storeCode anywhere) */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Nama Toko</th>
                    <th className="py-3 px-4">User ID Pegawai</th>
                    <th className="py-3 px-4 text-right">Produk</th>
                    <th className="py-3 px-4">Status Langganan</th>
                    <th className="py-3 px-4">Status Iklan</th>
                    <th className="py-3 px-4">Berakhir</th>
                    <th className="py-3 px-4 text-right">Pengaturan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingStores ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Memuat data toko...
                      </td>
                    </tr>
                  ) : stores.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Belum ada toko terdaftar. Klik &ldquo;Register Toko&rdquo; untuk memulai.
                      </td>
                    </tr>
                  ) : (
                    stores.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-900">{s.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-700">{s.userId}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {s.productCount}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              s.isSubscriptionValid ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {s.isSubscriptionValid
                              ? 'Aktif Berlangganan'
                              : !s.isActive
                                ? 'Dinonaktifkan'
                                : 'Paket Habis'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-700">
                          {formatAdStatus(s)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {formatDateId(s.subscriptionEndAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(s)}
                              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                s.isActive
                                  ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900'
                                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {s.isActive ? (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5" />
                                  Nonaktifkan
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  Aktifkan
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: TOKO YANG BERLANGGANAN */}
      {activeTab === 'berlangganan' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Toko yang Berlangganan
            </h2>
            <p className="text-sm text-slate-600">
              Daftar toko dengan paket aktif. Jika masa langganan habis atau dinonaktifkan, toko
              otomatis berpindah ke menu Toko Berhenti Berlangganan.
            </p>
          </div>

          {activeSubscribers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600 text-sm">
              Belum ada toko yang sedang berlangganan aktif.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeSubscribers.map((s) => (
                <article
                  key={s.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <p className="text-xs font-mono text-slate-500">User ID: {s.userId}</p>
                    <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                      {s.name}
                    </h3>
                    <div className="mt-3 space-y-1 text-sm text-slate-600">
                      <p>
                        Paket:{' '}
                        <span className="font-semibold text-slate-900">
                          {SUBSCRIPTION_PLANS.find((p) => p.id === s.subscriptionPlan)?.label ||
                            'Aktif'}
                        </span>
                      </p>
                      <p>
                        Berlaku hingga:{' '}
                        <span className="font-mono font-semibold text-emerald-700">
                          {formatDateId(s.subscriptionEndAt)}
                        </span>
                      </p>
                      <p>
                        Iklan Berbayar:{' '}
                        <span className="font-semibold text-[#0F4C81]">{formatAdStatus(s)}</span>
                      </p>
                      <p>
                        Data Produk Tersimpan:{' '}
                        <span className="font-mono font-semibold text-slate-900">
                          {s.productCount} produk
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Edit Nama / Password
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdConfigTarget(s)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#0F4C81] cursor-pointer"
                    >
                      Atur Iklan Berbayar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStopSubscription(s)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 cursor-pointer"
                    >
                      Hentikan Paket
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: TOKO BERHENTI BERLANGGANAN + PERPANJANG + MENU IKLAN BERBAYAR */}
      {activeTab === 'berhenti' && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Toko Berhenti Berlangganan
            </h2>
            <p className="text-sm text-slate-600">
              Toko yang paketnya habis atau dinonaktifkan otomatis muncul di sini. Seluruh data
              produk dan stok tetap utuh. Klik nama toko untuk langsung memperpanjang.
            </p>
          </div>

          {renewTarget && (
            <div className="bg-white rounded-3xl border border-sky-200 p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {renewStep === 'form'
                      ? `Perpanjang Langganan · ${renewTarget.name}`
                      : renewStep === 'plan'
                        ? 'Pilih Paket Perpanjangan Langganan'
                        : renewStep === 'ads_prompt'
                          ? 'Menu Iklan Berbayar'
                          : 'Pilih Paket Iklan Toko'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Data register toko sudah terisi otomatis dari data sebelumnya. Seluruh{' '}
                    {renewTarget.productCount} produk dan update pegawai tetap utuh.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRenewTarget(null)}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {renewStep === 'form' && (
                <form onSubmit={handleProceedToRenewPlan} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Toko *
                      </label>
                      <input
                        type="text"
                        required
                        value={renewName}
                        onChange={(e) => setRenewName(e.target.value)}
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        User ID Toko *
                      </label>
                      <input
                        type="text"
                        required
                        value={renewUserId}
                        onChange={(e) => setRenewUserId(e.target.value)}
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Password Pegawai Baru (Opsional)
                      </label>
                      <input
                        type="text"
                        value={renewPassword}
                        onChange={(e) => setRenewPassword(e.target.value)}
                        placeholder="Kosongkan agar pakai password lama"
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setRenewTarget(null)}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-sm font-semibold cursor-pointer"
                    >
                      Lanjutkan Berlangganan
                    </button>
                  </div>
                </form>
              )}

              {renewStep === 'plan' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {SUBSCRIPTION_PLANS.map((plan) => (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={renewSubmitting}
                        onClick={() => handleConfirmRenewPlan(plan.id)}
                        className="text-left p-5 rounded-2xl border border-slate-200 hover:border-[#1D63DC] hover:bg-sky-50/50 transition-all cursor-pointer flex flex-col justify-between min-h-[136px] disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display font-bold text-slate-900 text-lg">
                            {plan.label}
                          </span>
                          <CreditCard className="w-5 h-5 text-[#1D63DC]" />
                        </div>
                        <div>
                          <p className="font-mono text-2xl font-bold text-[#0F4C81] tabular-nums">
                            {plan.priceLabel}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            Aktifkan kembali akun untuk {plan.months} bulan
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRenewStep('form')}
                    className="text-sm text-slate-600 hover:text-slate-900 underline cursor-pointer"
                  >
                    ← Kembali ke Data Toko
                  </button>
                </div>
              )}

              {(renewStep === 'ads_prompt' || renewStep === 'ads_store_plan') &&
                renderPaidAdsStep(renewTarget, renewStep, setRenewStep, 'renew', () => {
                  handleAssignAdPlan(renewTarget, 'developer', undefined, 'renew', true);
                })}
            </div>
          )}

          {stoppedSubscribers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600 text-sm">
              Tidak ada toko yang berhenti berlangganan saat ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stoppedSubscribers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleStartRenewStore(s)}
                  className="text-left bg-white rounded-2xl border border-slate-200 hover:border-[#1D63DC] p-5 transition-all cursor-pointer flex flex-col justify-between space-y-3"
                >
                  <div>
                    <p className="text-xs font-mono text-slate-500">User ID: {s.userId}</p>
                    <h3 className="font-display text-lg font-bold text-[#1D63DC] mt-0.5">
                      {s.name}
                    </h3>
                    <p className="text-xs font-semibold text-red-700 mt-2">
                      {!s.isActive ? 'Akun Dinonaktifkan' : 'Masa Paket Habis'} ·{' '}
                      {formatDateId(s.subscriptionEndAt)}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Data tersimpan utuh: {s.productCount} produk
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-[#1D63DC] pt-2 border-t border-slate-100">
                    Klik untuk Perpanjang Langganan →
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MENU IKLAN BERBAYAR (IKLAN PENGEMBANG & PENGATURAN IKLAN TOKO) */}
      {activeTab === 'iklan' && (
        <section className="space-y-8">
          {/* 10 Video + 10 Banner Image Slot Manager for Developer Ads */}
          <VideoAdsManager
            title="Iklan Pengembang (10 Video Maks. 60 Detik & 10 Banner Gambar)"
            subtitle="Video (16:9 suara otomatis) tampil di atas dan bawah hero beranda, sedangkan gambar banner tampil di bagian paling bawah beranda bagi toko dengan mode Iklan Pengembang."
            storageMode="server"
            videoListEndpoint="/api/dev/ads/videos"
            videoUploadEndpointBase="/api/dev/ads/upload"
            videoDeleteEndpointBase="/api/dev/ads/videos"
            bannerListEndpoint="/api/dev/ads/banners"
            bannerUploadEndpointBase="/api/dev/ads/banners/upload"
            bannerDeleteEndpointBase="/api/dev/ads/banners"
            authToken={devToken}
            onUnauthorized={() => setDevToken(null)}
            onAdsChanged={() => {
              onAdsChanged?.();
              onStoresChanged();
            }}
          />

          {/* Per-store Paid Ad Package Allocation */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Pengaturan Iklan Toko vs Iklan Pengembang per Toko
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Aktifkan paket Iklan Toko (3/6/12 bulan) agar pegawai toko memiliki menu Iklan
                Berbayar sendiri, atau gunakan Iklan Pengembang.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {stores.map((s) => (
                <div
                  key={s.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-display font-bold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-600">
                      User ID: <span className="font-mono">{s.userId}</span> · Status Iklan:{' '}
                      <strong className="text-[#0F4C81]">{formatAdStatus(s)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdConfigTarget(s)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0F4C81] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Megaphone className="w-4 h-4" />
                    Pilih Paket Iklan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: HAPUS KONSUMEN / PELANGGAN PERMANEN */}
      {activeTab === 'hapus' && (
        <section className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Hapus Konsumen (Pelanggan Toko Terdaftar)
              </h2>
              <p className="text-sm text-slate-600">
                Cari nama toko atau User ID pelanggan terdaftar. Menghapus permanen akan menghapus
                seluruh penyimpanan data toko tersebut (produk, stok, foto, video iklan, dan
                laporan).
              </p>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={deleteSearch}
                onChange={(e) => setDeleteSearch(e.target.value)}
                placeholder="Cari nama toko atau User ID..."
                className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {matchingDeleteStores.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">
                  Tidak ada pelanggan terdaftar yang cocok dengan pencarian.
                </p>
              ) : (
                matchingDeleteStores.map((s) => (
                  <div
                    key={s.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-600 font-mono">
                        User ID: {s.userId} · {s.productCount} produk tersimpan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      Hapus Permanen
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* CONFIGURE PAID AD MODAL (FROM TAB 2 OR TAB 4) */}
      {adConfigTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 border border-slate-200 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Iklan Berbayar · {adConfigTarget.name}
                </h3>
                <p className="text-xs text-slate-600">
                  Pilih paket Iklan Toko atau alihkan ke Iklan Pengembang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdConfigTarget(null)}
                className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs font-bold text-slate-700">1. Paket Iklan Toko (Buka di Menu Pegawai)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {AD_SUBSCRIPTION_PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    disabled={adSaving}
                    onClick={() => handleAssignAdPlan(adConfigTarget, 'store', plan.id, 'modal')}
                    className="text-left p-4 rounded-2xl border border-slate-200 hover:border-[#1D63DC] hover:bg-sky-50/50 cursor-pointer flex flex-col justify-between min-h-[116px] disabled:opacity-60"
                  >
                    <span className="font-display font-bold text-slate-900">{plan.label}</span>
                    <div>
                      <p className="font-mono text-lg font-bold text-[#0F4C81] tabular-nums">
                        {plan.priceLabel}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Aktif {plan.months} bulan</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">2. Mode Iklan Pengembang</p>
                  <p className="text-xs text-slate-600">
                    Menampilkan 10 video promosi yang diunggah oleh Pengembang.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={adSaving}
                  onClick={() =>
                    handleAssignAdPlan(adConfigTarget, 'developer', undefined, 'modal')
                  }
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                >
                  Pakai Iklan Pengembang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT STORE MODAL */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Ubah Data Toko · {editTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStore} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Toko *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  User ID Pegawai Toko *
                </label>
                <input
                  type="text"
                  required
                  value={editUserId}
                  onChange={(e) => setEditUserId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Atur Password Pegawai Baru (Opsional)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="Kosongkan jika tidak mengubah password"
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1D63DC] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {editSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PERMANENT DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-bold text-red-700">
              Hapus Permanen Seluruh Data Toko?
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Anda akan menghapus permanen toko <strong>{deleteTarget.name}</strong> (User ID:{' '}
              {deleteTarget.userId}). Semua data produk, harga, stok, foto, video iklan, riwayat
              pencarian, penilaian, dan laporan toko ini akan terhapus selamanya.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteStore}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
