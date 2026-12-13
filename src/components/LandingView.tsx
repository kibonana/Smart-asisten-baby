import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Download,
  Lock,
  MapPin,
  QrCode,
  Smartphone,
  Tag,
  X,
} from 'lucide-react';
import { buildStoreQrUrl, PLAY_STORE_URL } from '../config/appUrl';
import type { HomeAdsPayload, StorePublicInfo } from '../types';
import { ConsumerOrderTrackerSection } from './ConsumerOrderTrackerSection';
import { HomeAdBannerBar } from './HomeAdBannerBar';
import { DuluinLogoMark, PastelBagHeartIcon } from './MockupIcons';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { useI18n } from '../i18n/I18nContext';

interface LandingViewProps {
  selectedStore: StorePublicInfo | null;
  homeAds: HomeAdsPayload;
  isBarcodeConsumerMode?: boolean;
  sessionId?: string;
  whatsappNumber?: string;
  onSelectConsumer: () => void;
  onSelectStaff: () => void;
  onBackToStoreSelector?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  selectedStore,
  homeAds,
  isBarcodeConsumerMode = false,
  sessionId,
  whatsappNumber,
  onSelectConsumer,
  onSelectStaff,
  onBackToStoreSelector,
}) => {
  const { t, tr } = useI18n();
  const [blockedWarning, setBlockedWarning] = useState('');
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloadingQr, setDownloadingQr] = useState(false);

  const isStoreReady = Boolean(selectedStore && selectedStore.isActive);
  const storeBrowserUrl = useMemo(() => buildStoreQrUrl(selectedStore?.id), [selectedStore?.id]);

  useEffect(() => {
    if (!barcodeModalOpen || !storeBrowserUrl) return;
    let cancelled = false;
    setQrDataUrl('');
    QRCode.toDataURL(storeBrowserUrl, {
      errorCorrectionLevel: 'M',
      width: 512,
      margin: 2,
      color: {
        dark: '#1E293B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [barcodeModalOpen, storeBrowserUrl]);

  const handleDownloadBarcode = async () => {
    if (!qrDataUrl || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 680;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(0, 0, canvas.width, 132);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Duluin', canvas.width / 2, 56);

      ctx.fillStyle = '#0369A1';
      ctx.font = '600 22px sans-serif';
      ctx.fillText(selectedStore?.name || 'Toko Resmi Duluin', canvas.width / 2, 98);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat QR image'));
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, 100, 176, 480, 480);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('Barcode Link Toko', canvas.width / 2, 706);

      ctx.fillStyle = '#475569';
      ctx.font = '18px sans-serif';
      ctx.fillText('Jalur prioritas belanja harian mu', canvas.width / 2, 746);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = (selectedStore?.name || 'toko')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.download = `duluin-barcode-${slug || 'toko'}.png`;
      link.href = pngUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleConsumerClick = () => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isActive) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectConsumer();
  };

  const handleStaffClick = () => {
    if (!selectedStore) {
      setBlockedWarning(t('landing.blockedNotice'));
      return;
    }
    if (!selectedStore.isActive) {
      setBlockedWarning(
        selectedStore.blockReason ? tr(selectedStore.blockReason) : t('landing.blockedNotice')
      );
      return;
    }
    setBlockedWarning('');
    onSelectStaff();
  };

  const hasBottomBanners = homeAds.banners.length > 0;

  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 pt-5 sm:pt-8 lg:pt-10 pb-24 sm:pb-28 space-y-6 lg:space-y-8 overflow-x-clip">
      {onBackToStoreSelector && (
        <div>
          <button
            type="button"
            onClick={onBackToStoreSelector}
            className="min-h-[42px] px-4 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Pilih Toko Lain</span>
          </button>
        </div>
      )}

      {/* MAIN HERO SECTION */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-7 animate-pastel-enter stagger-1">
          <div className="h-full rounded-3xl bg-white/95 backdrop-blur-xs border border-sky-200/80 p-5 sm:p-8 lg:p-9 shadow-[0_18px_45px_rgba(148,163,184,0.2)] flex flex-col justify-between">
            <div>
              {/* Brand & Store Lockup */}
              <div className="flex items-center gap-3.5 mb-5">
                <DuluinLogoMark className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-lg sm:text-xl 2xl:text-2xl font-extrabold text-[#1E293B] leading-snug break-words">
                    {selectedStore?.name || 'Duluin'}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#475569] leading-snug">
                    Duluin · Jalur prioritas belanja harian mu
                  </p>
                </div>
              </div>

              {/* Headline */}
              <h1
                className="font-display text-[1.85rem] sm:text-4xl lg:text-[2.35rem] font-black leading-[1.15] tracking-tight text-[#1E293B] mb-3"
                style={{ textWrap: 'balance' }}
              >
                {selectedStore?.name ? (
                  <>
                    Selamat Datang di{' '}
                    <span className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#0D9488] bg-clip-text text-transparent">
                      {selectedStore.name}
                    </span>
                  </>
                ) : (
                  'Jalur prioritas belanja harian mu'
                )}
              </h1>

              <p className="text-sm sm:text-base text-[#475569] font-medium leading-relaxed max-w-2xl mb-5">
                Pilih kebutuhan harian Anda langsung dari katalog toko, lanjutkan ke keranjang, dan selesaikan pesanan dengan cepat tanpa antre panjang.
              </p>

              {blockedWarning && (
                <div className="mb-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <p>{blockedWarning}</p>
                </div>
              )}

              {/* MAIN ACTION BUTTONS */}
              <div className="space-y-3">
                <div className={`grid grid-cols-1 ${isBarcodeConsumerMode ? '' : 'sm:grid-cols-2'} gap-3`}>
                  <button
                    type="button"
                    onClick={handleConsumerClick}
                    className={`btn-pastel-spring group w-full flex items-center justify-between gap-3 text-left px-5 py-4 sm:py-5 rounded-3xl border min-h-[84px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/60 ${
                      isStoreReady
                        ? 'btn-pastel-shimmer bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] text-[#1E293B] border-sky-300 shadow-[0_12px_28px_rgba(125,211,252,0.34)]'
                        : 'bg-slate-200 border-slate-300 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-12 h-12 rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-xs">
                        <PastelBagHeartIcon className="w-7 h-7" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug text-[#1E293B]">
                          Mulai Belanja · Konsumen
                        </span>
                        <span className="block text-xs sm:text-sm mt-0.5 leading-snug text-[#334155] font-medium">
                          Lihat Katalog & Pesan Produk
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 shrink-0 text-[#0F172A] opacity-85 group-hover:translate-x-1 transition-transform" />
                  </button>

                  {!isBarcodeConsumerMode && (
                    <button
                      type="button"
                      onClick={handleStaffClick}
                      className={`btn-pastel-spring group w-full flex items-center justify-between gap-3 text-left px-5 py-4 sm:py-5 rounded-3xl border min-h-[84px] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/45 ${
                        isStoreReady
                          ? 'bg-gradient-to-br from-[#F8FAFC] to-[#E0F2FE]/80 hover:from-[#F0F9FF] hover:to-[#BAE6FD]/55 text-[#1E293B] border-sky-200 shadow-[0_8px_22px_rgba(148,163,184,0.16)]'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-12 h-12 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                          <Lock className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                            Menu Pegawai / Toko
                          </span>
                          <span className="block text-xs sm:text-sm text-[#475569] mt-0.5 leading-snug">
                            Katalog · Orderan · Owner
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-[#0284C7] shrink-0 group-hover:translate-x-1 transition-transform" />
                    </button>
                  )}
                </div>

                {/* BARCODE LINK TOKO ENTRY */}
                {!isBarcodeConsumerMode && selectedStore && (
                  <button
                    type="button"
                    onClick={() => setBarcodeModalOpen(true)}
                    className="btn-pastel-spring group w-full flex items-center justify-between gap-3.5 px-5 py-3.5 rounded-2xl border bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/90 hover:to-[#FDE68A]/80 border-amber-200 text-[#1E293B] cursor-pointer shadow-[0_6px_16px_rgba(253,230,138,0.25)]"
                  >
                    <div className="flex items-center gap-3 text-left min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#FDE68A] text-[#92400E] flex items-center justify-center shrink-0">
                        <QrCode className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                          Barcode Link Toko
                        </span>
                        <span className="block text-xs text-[#475569] leading-snug break-words">
                          Bagikan atau cetak QR toko agar pelanggan langsung masuk ke katalog toko ini
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#B45309] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Store Information Showcase */}
        <div className="lg:col-span-5 flex animate-pastel-enter stagger-3">
          <div className="w-full rounded-3xl bg-white/94 backdrop-blur-md p-5 sm:p-7 shadow-[0_18px_45px_rgba(15,23,42,0.09)] border border-slate-200/90 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#059669] p-6 text-white space-y-2 shadow-sm">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-50">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{selectedStore?.businessCategory || 'Toko Resmi Duluin'}</span>
                </p>
                <h2 className="font-display text-2xl font-extrabold leading-snug">
                  {selectedStore?.name || 'Duluin'}
                </h2>
                <p className="text-xs sm:text-sm text-sky-50/90 font-medium">
                  Jalur prioritas belanja harian mu
                </p>
              </div>

              <div className="space-y-2.5 text-xs sm:text-sm text-[#334155]">
                {selectedStore?.address && (
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80">
                    <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                    <span>{selectedStore.address}</span>
                  </div>
                )}

                {(selectedStore?.city || selectedStore?.province) && (
                  <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80">
                    <Building2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span className="font-semibold">
                      {[selectedStore.city, selectedStore.province].filter(Boolean).join(', ')}
                    </span>
                  </div>
                )}

                {selectedStore?.isBranch && selectedStore.branchLabel && (
                  <p className="text-xs font-bold text-amber-800 px-1">
                    Cabang · {selectedStore.branchLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-sky-100 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#475569]">
                Aplikasi Konsumen & Toko Gratis
              </span>
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Download Aplikasi</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE CONSUMER ORDER TRACKER FOR THIS STORE */}
      {selectedStore && (
        <div className="space-y-3">
          <NotificationPermissionBanner
            role="consumer"
            storeId={selectedStore.id}
            phone={whatsappNumber}
            compact
          />
          <ConsumerOrderTrackerSection
            storeId={selectedStore.id}
            storeName={selectedStore.name}
            sessionId={sessionId}
            whatsappNumber={whatsappNumber}
            title={`Pesanan Aktif Anda di ${selectedStore.name}`}
          />
        </div>
      )}

      {/* TARGETED BANNER IMAGE ADS */}
      {hasBottomBanners && <HomeAdBannerBar banners={homeAds.banners} storeId={selectedStore?.id} />}

      {/* BARCODE LINK TOKO MODAL */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="barcode-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBarcodeModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)]">
            <div className="sticky top-0 z-10 px-5 sm:px-6 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200/70 text-[#1E293B] flex items-center justify-between gap-3">
              <div>
                <h2 id="barcode-modal-title" className="font-display text-lg sm:text-xl font-extrabold">
                  Barcode Link Toko
                </h2>
                <p className="text-xs font-semibold text-[#0369A1]">
                  {selectedStore?.name || 'Duluin'} · Akses langsung katalog toko
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeModalOpen(false)}
                aria-label="Tutup"
                className="w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 text-center">
              <div className="mx-auto w-48 h-48 sm:w-56 sm:h-56 rounded-2xl border border-sky-200 bg-white p-3 flex items-center justify-center shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Barcode Link Toko"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300" />
                )}
              </div>

              <p className="text-xs text-[#475569] leading-relaxed">
                Scan QR code ini agar pelanggan langsung membuka halaman katalog toko{' '}
                <span className="font-bold text-[#1E293B]">{selectedStore?.name}</span> di Duluin.
              </p>

              <div className="bg-[#F0F9FF] rounded-2xl border border-sky-200 px-3.5 py-2.5 text-left space-y-1">
                <p className="text-[11px] font-medium text-[#475569]">Link Resmi Toko:</p>
                <p className="font-mono text-xs text-[#0369A1] break-all select-all">
                  {storeBrowserUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!qrDataUrl || downloadingQr}
                  onClick={handleDownloadBarcode}
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#1E293B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 shrink-0 text-[#0284C7]" />
                  <span>{downloadingQr ? 'Mengunduh...' : 'Download Barcode Link Toko'}</span>
                </button>

                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-pastel-spring min-h-[48px] px-4 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(125,211,252,0.28)]"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Download Aplikasi</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
