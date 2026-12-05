import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MapPin,
  Plus,
  ShieldAlert,
  Store,
  UserCheck,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_PRICING_CONFIG,
  formatRupiah,
  getPlanMonths,
} from '../constants/categories';
import { isFirebaseConfigured } from '../services/firebase';
import {
  createStoreRequestInFirestore,
  fetchPricingConfigFromFirestore,
  fetchSalesAccountWithVerifierFromFirestore,
  listSalesStoreRequestsFromFirestore,
  subscribePricingConfigInFirestore,
  subscribeSalesStoreRequestsInFirestore,
} from '../services/firestoreSync';
import {
  loadCachedPricingConfig,
  loadCachedSalesRequests,
  saveCachedPricingConfig,
  saveCachedSalesRequests,
} from '../storage/salesDeviceDb';
import type {
  PricingConfigRecord,
  SalesAccountRecord,
  StoreRegistrationRequestRecord,
  StoreRequestStatus,
} from '../types';
import {
  StoreRegistrationForm,
  type UnifiedStoreRegistrationPayload,
} from './StoreRegistrationForm';

interface SalesPortalViewProps {
  salesAccount: SalesAccountRecord;
  isOnline: boolean;
  onLogoutSales: () => void;
}

type SalesRequestFilter = 'all' | StoreRequestStatus;

export const SalesPortalView: React.FC<SalesPortalViewProps> = ({
  salesAccount,
  isOnline,
  onLogoutSales,
}) => {
  const [liveAccount, setLiveAccount] = useState<SalesAccountRecord>(salesAccount);
  const [pricingConfig, setPricingConfig] = useState<PricingConfigRecord>(() =>
    loadCachedPricingConfig()
  );
  const [requests, setRequests] = useState<StoreRegistrationRequestRecord[]>(() =>
    loadCachedSalesRequests(salesAccount.userId)
  );
  const [showForm, setShowForm] = useState<boolean>(
    () => loadCachedSalesRequests(salesAccount.userId).length === 0
  );
  const [statusFilter, setStatusFilter] = useState<SalesRequestFilter>('all');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');

  useEffect(() => {
    setLiveAccount(salesAccount);
    const cached = loadCachedSalesRequests(salesAccount.userId);
    setRequests(cached);
    setShowForm(cached.length === 0);
  }, [salesAccount]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    let cancelled = false;
    void fetchPricingConfigFromFirestore().then((cfg) => {
      if (!cancelled && cfg) {
        setPricingConfig(cfg);
        saveCachedPricingConfig(cfg);
      }
    });

    const unsubPricing = subscribePricingConfigInFirestore((cfg) => {
      if (!cancelled) {
        setPricingConfig(cfg);
        saveCachedPricingConfig(cfg);
      }
    });

    void listSalesStoreRequestsFromFirestore(salesAccount.userId).then((list) => {
      if (!cancelled && list.length > 0) {
        setRequests(list);
        saveCachedSalesRequests(salesAccount.userId, list);
      }
    });

    const unsubRequests = subscribeSalesStoreRequestsInFirestore(salesAccount.userId, (list) => {
      if (!cancelled) {
        setRequests(list);
        saveCachedSalesRequests(salesAccount.userId, list);
      }
    });

    void fetchSalesAccountWithVerifierFromFirestore(salesAccount.userId).then((res) => {
      if (!cancelled && res?.account) {
        setLiveAccount(res.account);
      }
    });

    return () => {
      cancelled = true;
      unsubPricing();
      unsubRequests();
    };
  }, [salesAccount.userId]);

  const counts = useMemo(() => {
    return {
      all: requests.length,
      pending: requests.filter((r) => r.status === 'pending').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleSubmitRegistration = async (payload: UnifiedStoreRegistrationPayload) => {
    setErrorMsg('');
    setNotice('');

    if (!isFirebaseConfigured) {
      throw new Error('Firebase Firestore belum terkonfigurasi.');
    }
    if (!isOnline) {
      throw new Error('Koneksi internet diperlukan untuk mengirim pengajuan ke antrean Pengembang.');
    }

    const latestSales = await fetchSalesAccountWithVerifierFromFirestore(salesAccount.userId);
    if (latestSales && !latestSales.account.isActive) {
      setLiveAccount(latestSales.account);
      throw new Error(
        'Akun Sales Anda sedang dinonaktifkan oleh Pengembang sehingga tidak dapat mengirim pengajuan baru.'
      );
    }

    setSubmitting(true);
    try {
      const created = await createStoreRequestInFirestore({
        sales: latestSales?.account || liveAccount,
        ...payload,
      });
      setRequests((prev) => {
        const next = [created, ...prev.filter((r) => r.id !== created.id)];
        saveCachedSalesRequests(salesAccount.userId, next);
        return next;
      });
      setShowForm(false);
      setNotice(
        `Pengajuan pendaftaran toko "${created.storeName}" berhasil masuk ke antrean Pengembang dengan status Menunggu Persetujuan.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (req: StoreRegistrationRequestRecord) => {
    if (req.status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Aktif / Disetujui</span>
        </span>
      );
    }
    if (req.status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-700 text-xs font-extrabold">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Ditolak</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Menunggu Persetujuan</span>
      </span>
    );
  };

  return (
    <main className="w-full max-w-6xl 2xl:max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-9 space-y-6 animate-pastel-enter">
      {/* Header Sales Portal */}
      <header className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border border-sky-200 p-5 sm:p-7 text-[#1E293B] shadow-[0_14px_36px_rgba(148,163,184,0.18)] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-sky-200 text-xs font-bold text-[#0369A1]">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Portal Sales Lapangan · Smart Baby Assistant</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E293B]">
              Halo, {liveAccount.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#475569]">
              <span className="font-mono font-bold text-[#0369A1]">@{liveAccount.userId}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                Wilayah: <strong className="text-[#1E293B]">{liveAccount.region}</strong>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  liveAccount.isActive
                    ? 'bg-[#ECFDF5] text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {liveAccount.isActive ? 'Akun Sales Aktif' : 'Akun Sales Dinonaktifkan'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {liveAccount.isActive && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setShowForm((prev) => !prev);
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_6px_16px_rgba(253,230,138,0.45)] btn-pastel-spring"
              >
                <Plus className="w-4 h-4" />
                <span>{showForm ? 'Tutup Form Pengajuan' : 'Ajukan Pendaftaran Toko'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogoutSales}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-white/90 hover:bg-rose-50 border border-sky-200 hover:border-rose-200 text-[#1E293B] hover:text-rose-700 text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors btn-pastel-spring"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Sales</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Status Pengajuan */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
          <div className="rounded-2xl bg-[#FFFBEB]/95 border border-[#FDE68A] px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-[#92400E] leading-tight">Menunggu</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-[#B45309] tabular-nums">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5]/95 border border-emerald-200 px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-emerald-800 leading-tight">Aktif / Disetujui</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-emerald-700 tabular-nums">
              {counts.approved}
            </p>
          </div>
          <div className="rounded-2xl bg-rose-50/95 border border-rose-200 px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-rose-800 leading-tight">Ditolak</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-rose-700 tabular-nums">
              {counts.rejected}
            </p>
          </div>
        </div>
      </header>

      {!liveAccount.isActive && (
        <div
          role="alert"
          className="p-4 rounded-3xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-start gap-2.5"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <span>
            Akun Sales Anda sedang dinonaktifkan oleh Pengembang. Anda hanya dapat melihat riwayat
            pengajuan sebelumnya hingga diaktifkan kembali.
          </span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="p-4 rounded-3xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm font-semibold flex items-start gap-2.5"
        >
          <WifiOff className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <span>
            Perangkat sedang offline. Sambungkan ke internet untuk mengirim pengajuan pendaftaran
            toko baru atau menerima pembaruan persetujuan Pengembang secara real-time.
          </span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-4 rounded-3xl bg-[#ECFDF5] border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <BadgeCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-3xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold"
        >
          {errorMsg}
        </div>
      )}

      {/* Form Pendaftaran Toko Terpadu (Sama persis dengan Menu Pengembang) */}
      {showForm && liveAccount.isActive && (
        <StoreRegistrationForm
          mode="sales"
          pricingConfig={pricingConfig || DEFAULT_PRICING_CONFIG}
          submitting={submitting}
          onCancel={requests.length > 0 ? () => setShowForm(false) : undefined}
          onSubmit={handleSubmitRegistration}
        />
      )}

      {/* Daftar Pengajuan Toko Milik Sales Ini */}
      <section className="rounded-3xl bg-white/95 border border-sky-200 p-5 sm:p-7 shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sky-100 pb-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
              <Store className="w-5 h-5 text-[#0284C7]" />
              Riwayat Pengajuan Pendaftaran Toko Anda
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Status diperbarui otomatis saat Pengembang menyetujui (Accept) atau menolak pengajuan.
              Sales tidak dapat mengaktifkan toko sendiri maupun mengakses data internal toko lain.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${counts.all})` },
                { id: 'pending', label: `Menunggu (${counts.pending})` },
                { id: 'approved', label: `Aktif (${counts.approved})` },
                { id: 'rejected', label: `Ditolak (${counts.rejected})` },
              ] as Array<{ id: SalesRequestFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer btn-pastel-spring ${
                  statusFilter === tab.id
                    ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#475569] hover:bg-[#E0F2FE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="rounded-3xl bg-[#F0F9FF] border border-dashed border-sky-200 p-8 text-center space-y-2">
            <p className="font-display font-bold text-[#1E293B]">
              Belum ada pengajuan pendaftaran toko pada filter ini.
            </p>
            {liveAccount.isActive && !showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-2 min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 btn-pastel-spring"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Pengajuan Toko Baru
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredRequests.map((req) => (
              <article
                key={req.id}
                className="rounded-3xl border border-sky-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                        {req.storeName}
                      </h3>
                      {renderStatusBadge(req)}
                      {req.status === 'approved' && req.approvedStoreId && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono text-xs font-extrabold">
                          Store ID #{req.approvedStoreId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#475569]">
                      Diajukan:{' '}
                      {new Date(req.createdAt).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                      {req.reviewedAt && (
                        <>
                          {' '}
                          · Diproses:{' '}
                          {new Date(req.reviewedAt).toLocaleString('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] font-bold text-[#475569]">Total Biaya Paket</p>
                    <p className="font-mono text-lg font-black text-[#0369A1] tabular-nums">
                      {formatRupiah(req.finalTotalPrice)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-white rounded-2xl border border-sky-100 p-3.5">
                  <div>
                    <p className="text-[#475569] font-semibold">User ID Pegawai Toko</p>
                    <p className="font-mono font-bold text-[#1E293B] mt-0.5">{req.staffUserId}</p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">User ID Menu Owner</p>
                    <p className="font-mono font-bold text-[#1E293B] mt-0.5">{req.ownerUserId}</p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">Paket Toko Terdaftar</p>
                    <p className="font-bold text-[#1E293B] mt-0.5">
                      {getPlanMonths(req.subscriptionPlan)} Bulan ·{' '}
                      {formatRupiah(req.subscriptionPrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">Paket Iklan Berbayar</p>
                    <p className="font-bold text-[#1E293B] mt-0.5">
                      {req.adMode === 'store' && req.adPlan
                        ? `Iklan Toko (${getPlanMonths(req.adPlan)} bln) · ${formatRupiah(req.adPrice)}`
                        : req.adMode === 'developer'
                          ? 'Iklan Pengembang'
                          : 'Tanpa Paket Iklan'}
                    </p>
                  </div>
                </div>

                {(req.discountType !== 'none' && req.discountValue > 0) ||
                req.paymentNote ||
                req.paymentProofUrl ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] pt-1">
                    <div className="space-y-1">
                      {req.discountType !== 'none' && req.discountValue > 0 && (
                        <p className="font-semibold text-emerald-700">
                          Tambahan Diskon:{' '}
                          {req.discountType === 'percent'
                            ? `${req.discountValue}%`
                            : formatRupiah(req.discountValue)}
                        </p>
                      )}
                      {req.paymentNote && (
                        <p>
                          <strong>Catatan Pembayaran:</strong> {req.paymentNote}
                        </p>
                      )}
                    </div>

                    {req.paymentProofUrl && (
                      <button
                        type="button"
                        onClick={() => setProofPreviewUrl(req.paymentProofUrl)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white border border-sky-200 hover:bg-[#E0F2FE] text-[#0369A1] font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat Bukti Pembayaran
                      </button>
                    )}
                  </div>
                ) : null}

                {req.status === 'rejected' && req.rejectionReason && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                    <strong>Alasan Penolakan:</strong> {req.rejectionReason}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Preview Bukti Pembayaran */}
      {proofPreviewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-5 space-y-3 border border-sky-200 shadow-[0_24px_54px_rgba(148,163,184,0.3)] animate-pastel-enter">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#1E293B]">
                Bukti Pembayaran Pengajuan
              </h3>
              <button
                type="button"
                onClick={() => setProofPreviewUrl('')}
                className="w-9 h-9 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer btn-pastel-spring"
                aria-label="Tutup pratinjau"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={proofPreviewUrl}
              alt="Bukti pembayaran"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-50"
            />
          </div>
        </div>
      )}
    </main>
  );
};
