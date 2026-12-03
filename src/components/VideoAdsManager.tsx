import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Film,
  Image as ImageIcon,
  Loader2,
  Tag,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { BRAND_AD_DURATION_OPTIONS, formatDateId } from '../constants/categories';
import {
  deleteDeviceAdBanner,
  deleteDeviceAdVideo,
  listDeviceAdBanners,
  listDeviceAdVideos,
  saveDeviceAdBanner,
  saveDeviceAdVideo,
} from '../storage/deviceStoreDb';
import {
  deleteDevAdBannerFromDevice,
  deleteDevAdVideoFromDevice,
  loadDeveloperDeviceSnapshot,
  saveDevAdBannerToDevice,
  saveDevAdVideoToDevice,
} from '../storage/developerDeviceDb';
import type { AdBannerRecord, AdVideoRecord } from '../types';

interface VideoAdsManagerProps {
  title: string;
  subtitle: string;
  storageMode: 'device' | 'server';
  storeId?: number;
  developerLocalFallback?: boolean;
  // Server endpoints used when storageMode === 'server' (Developer Ads)
  videoListEndpoint?: string;
  videoUploadEndpointBase?: string;
  videoDeleteEndpointBase?: string;
  bannerListEndpoint?: string;
  bannerUploadEndpointBase?: string;
  bannerDeleteEndpointBase?: string;
  authToken?: string;
  onUnauthorized?: () => void;
  onAdsChanged?: () => void;
}

type AdMediaTab = 'video' | 'banner';
type AdManagerStep = 'brand_setup' | 'upload_content';

function readVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(dur) || dur <= 0) {
        reject(new Error('Durasi video tidak dapat dibaca.'));
        return;
      }
      resolve(dur);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Format video tidak didukung browser. Gunakan MP4 atau WebM.'));
    };
    video.src = url;
  });
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export const VideoAdsManager: React.FC<VideoAdsManagerProps> = ({
  title,
  subtitle,
  storageMode,
  storeId,
  developerLocalFallback = false,
  videoListEndpoint,
  videoUploadEndpointBase,
  videoDeleteEndpointBase,
  bannerListEndpoint,
  bannerUploadEndpointBase,
  bannerDeleteEndpointBase,
  authToken = '',
  onUnauthorized,
  onAdsChanged,
}) => {
  const [step, setStep] = useState<AdManagerStep>('brand_setup');
  const [mediaTab, setMediaTab] = useState<AdMediaTab>('video');
  const [videos, setVideos] = useState<AdVideoRecord[]>([]);
  const [banners, setBanners] = useState<AdBannerRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [brandNameInput, setBrandNameInput] = useState('');
  const [selectedPackageMonths, setSelectedPackageMonths] = useState<number>(3);
  const [setupError, setSetupError] = useState('');

  const [uploadingVideoSlot, setUploadingVideoSlot] = useState<number | null>(null);
  const [deletingVideoSlot, setDeletingVideoSlot] = useState<number | null>(null);
  const [uploadingBannerSlot, setUploadingBannerSlot] = useState<number | null>(null);
  const [deletingBannerSlot, setDeletingBannerSlot] = useState<number | null>(null);

  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmitBrandSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brandNameInput.trim();
    if (!cleanBrand) {
      setSetupError('Nama brand wajib diisi terlebih dahulu.');
      return;
    }
    setSetupError('');
    setMessage(null);
    setStep('upload_content');
  };

  const loadAllAds = useCallback(async () => {
    setLoading(true);
    try {
      if (storageMode === 'device') {
        if (!storeId) {
          setVideos([]);
          setBanners([]);
          return;
        }
        const canUseServer =
          Boolean(authToken && authToken !== 'offline-staff' && authToken !== 'offline-owner') &&
          (typeof navigator === 'undefined' || navigator.onLine !== false);
        if (canUseServer) {
          try {
            const [vRes, bRes] = await Promise.all([
              fetch('/api/staff/ads/videos', {
                headers: { Authorization: `Bearer ${authToken}` },
              }),
              fetch('/api/staff/ads/banners', {
                headers: { Authorization: `Bearer ${authToken}` },
              }),
            ]);
            if (vRes.ok && bRes.ok) {
              const vData = await vRes.json();
              const bData = await bRes.json();
              setVideos((vData.videos || []) as AdVideoRecord[]);
              setBanners((bData.banners || []) as AdBannerRecord[]);
              return;
            }
          } catch {
            // Fallback to local device storage when offline
          }
        }
        const [vList, bList] = await Promise.all([
          listDeviceAdVideos(storeId),
          listDeviceAdBanners(storeId),
        ]);
        setVideos(vList);
        setBanners(bList);
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        const snap = await loadDeveloperDeviceSnapshot();
        setVideos(snap.videos);
        setBanners(snap.banners);
      } else {
        try {
          const [vRes, bRes] = await Promise.all([
            videoListEndpoint
              ? fetch(videoListEndpoint, { headers: { Authorization: `Bearer ${authToken}` } })
              : Promise.resolve(null),
            bannerListEndpoint
              ? fetch(bannerListEndpoint, { headers: { Authorization: `Bearer ${authToken}` } })
              : Promise.resolve(null),
          ]);

          if (vRes?.status === 401 || vRes?.status === 403 || bRes?.status === 401 || bRes?.status === 403) {
            onUnauthorized?.();
            return;
          }

          if (vRes) {
            const vData = await vRes.json();
            if (!vRes.ok) throw new Error(vData.error || 'Gagal memuat video iklan.');
            setVideos((vData.videos || []) as AdVideoRecord[]);
          }
          if (bRes) {
            const bData = await bRes.json();
            if (!bRes.ok) throw new Error(bData.error || 'Gagal memuat banner iklan.');
            setBanners((bData.banners || []) as AdBannerRecord[]);
          }
        } catch (netErr: any) {
          if (developerLocalFallback) {
            const snap = await loadDeveloperDeviceSnapshot();
            setVideos(snap.videos);
            setBanners(snap.banners);
          } else {
            throw netErr;
          }
        }
      }
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Gagal memuat media iklan.' });
    } finally {
      setLoading(false);
    }
  }, [
    storageMode,
    storeId,
    developerLocalFallback,
    videoListEndpoint,
    bannerListEndpoint,
    authToken,
    onUnauthorized,
  ]);

  useEffect(() => {
    loadAllAds();
  }, [loadAllAds]);

  // --- VIDEO UPLOAD & DELETE ---

  const handleUploadVideoSlot = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);

    if (file.size > 78 * 1024 * 1024) {
      setMessage({
        type: 'err',
        text: `Video Baris ${slot}: Ukuran file maksimal 75 MB.`,
      });
      return;
    }

    setUploadingVideoSlot(slot);
    try {
      const duration = await readVideoDurationSeconds(file);
      if (duration > 60) {
        setMessage({
          type: 'err',
          text: `Video Baris ${slot}: Durasi ${Math.ceil(duration)} detik melebihi batas maksimal 60 detik.`,
        });
        setUploadingVideoSlot(null);
        return;
      }

      const cleanBrand = brandNameInput.trim().slice(0, 80);
      const packageMonths = selectedPackageMonths;

      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung di perangkat.');
        await saveDeviceAdVideo(storeId, slot, file, file.type || 'video/mp4', duration, {
          brandName: cleanBrand,
          packageMonths,
        });
        if (
          authToken &&
          authToken !== 'offline-staff' &&
          authToken !== 'offline-owner' &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          const res = await fetch(`/api/staff/ads/upload/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'video/mp4',
              'X-Duration-Seconds': String(duration.toFixed(1)),
              'X-Package-Months': String(packageMonths),
              'X-Brand-Name': encodeURIComponent(cleanBrand),
            },
            body: file,
          });
          if (res.status === 401) {
            onUnauthorized?.();
            return;
          }
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData?.error || 'Gagal menyinkronkan video iklan ke server.');
          }
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration, {
          brandName: cleanBrand,
          packageMonths,
        });
      } else {
        const res = await fetch(`${videoUploadEndpointBase}/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'video/mp4',
            'X-Duration-Seconds': String(duration.toFixed(1)),
            'X-Package-Months': String(packageMonths),
            'X-Brand-Name': encodeURIComponent(cleanBrand),
          },
          body: file,
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal mengunggah video.');
        if (developerLocalFallback) {
          await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration, {
            brandName: cleanBrand,
            packageMonths,
            expiresAt: data.video?.expiresAt || null,
          }).catch(() => {});
        }
      }

      setMessage({
        type: 'ok',
        text: `Video Baris ${slot}${cleanBrand ? ` (${cleanBrand})` : ''} paket ${packageMonths} bulan berhasil diunggah dan langsung aktif sebagai iklan full-screen bersuara (mendukung 9:16, 16:9 & 1:1).`,
      });
      await loadAllAds();
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Gagal mengunggah video.' });
    } finally {
      setUploadingVideoSlot(null);
    }
  };

  const handleDeleteVideoSlot = async (slot: number) => {
    setDeletingVideoSlot(slot);
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung.');
        await deleteDeviceAdVideo(storeId, slot);
        if (
          authToken &&
          authToken !== 'offline-staff' &&
          authToken !== 'offline-owner' &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await fetch(`/api/staff/ads/videos/${slot}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await deleteDevAdVideoFromDevice(slot);
      } else {
        const res = await fetch(`${videoDeleteEndpointBase}/${slot}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menghapus video.');
        if (developerLocalFallback) {
          await deleteDevAdVideoFromDevice(slot).catch(() => {});
        }
      }
      setMessage({ type: 'ok', text: `Video Baris ${slot} dihapus.` });
      await loadAllAds();
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Gagal menghapus video.' });
    } finally {
      setDeletingVideoSlot(null);
    }
  };

  // --- BANNER IMAGE UPLOAD & DELETE ---

  const handleUploadBannerSlot = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);

    if (file.size > 15 * 1024 * 1024) {
      setMessage({
        type: 'err',
        text: `Banner Baris ${slot}: Ukuran gambar maksimal 15 MB.`,
      });
      return;
    }

    setUploadingBannerSlot(slot);
    try {
      const cleanBrand = brandNameInput.trim().slice(0, 80);
      const packageMonths = selectedPackageMonths;

      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung di perangkat.');
        await saveDeviceAdBanner(storeId, slot, file, file.type || 'image/jpeg', {
          brandName: cleanBrand,
          packageMonths,
        });
        if (
          authToken &&
          authToken !== 'offline-staff' &&
          authToken !== 'offline-owner' &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          const res = await fetch(`/api/staff/ads/banners/upload/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'image/jpeg',
              'X-Package-Months': String(packageMonths),
              'X-Brand-Name': encodeURIComponent(cleanBrand),
            },
            body: file,
          });
          if (res.status === 401) {
            onUnauthorized?.();
            return;
          }
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData?.error || 'Gagal menyinkronkan banner iklan ke server.');
          }
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
          brandName: cleanBrand,
          packageMonths,
        });
      } else {
        const res = await fetch(`${bannerUploadEndpointBase}/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'image/jpeg',
            'X-Package-Months': String(packageMonths),
            'X-Brand-Name': encodeURIComponent(cleanBrand),
          },
          body: file,
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar banner.');
        if (developerLocalFallback) {
          await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
            brandName: cleanBrand,
            packageMonths,
            expiresAt: data.banner?.expiresAt || null,
          }).catch(() => {});
        }
      }

      setMessage({
        type: 'ok',
        text: `Banner Baris ${slot}${cleanBrand ? ` (${cleanBrand})` : ''} paket ${packageMonths} bulan berhasil diunggah dan tampil di seluruh halaman konsumen.`,
      });
      await loadAllAds();
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Gagal mengunggah banner.' });
    } finally {
      setUploadingBannerSlot(null);
    }
  };

  const handleDeleteBannerSlot = async (slot: number) => {
    setDeletingBannerSlot(slot);
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung.');
        await deleteDeviceAdBanner(storeId, slot);
        if (
          authToken &&
          authToken !== 'offline-staff' &&
          authToken !== 'offline-owner' &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await fetch(`/api/staff/ads/banners/${slot}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await deleteDevAdBannerFromDevice(slot);
      } else {
        const res = await fetch(`${bannerDeleteEndpointBase}/${slot}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menghapus banner.');
        if (developerLocalFallback) {
          await deleteDevAdBannerFromDevice(slot).catch(() => {});
        }
      }
      setMessage({ type: 'ok', text: `Banner Baris ${slot} dihapus.` });
      await loadAllAds();
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Gagal menghapus banner.' });
    } finally {
      setDeletingBannerSlot(null);
    }
  };

  const videoBySlot = new Map(videos.map((v) => [v.slotNumber, v]));
  const bannerBySlot = new Map(banners.map((b) => [b.slotNumber, b]));

  const renderVideoSlots = (slots: number[], sectionTitle: string, sectionHint: string) => (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-200">
        <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
          <Film className="w-4 h-4 text-[#1D63DC]" />
          {sectionTitle}
        </h3>
        <span className="text-xs text-slate-600">{sectionHint}</span>
      </div>

      <div className="space-y-3">
        {slots.map((slot) => {
          const item = videoBySlot.get(slot);
          const isUploading = uploadingVideoSlot === slot;
          const isDeleting = deletingVideoSlot === slot;

          return (
            <div
              key={slot}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#1D63DC] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  #{slot}
                </div>

                {item ? (
                  <video
                    src={item.videoUrl}
                    controls
                    playsInline
                    className="w-full sm:w-52 aspect-video rounded-xl bg-slate-950 object-contain border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-full sm:w-52 aspect-video rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-xs text-slate-400 shrink-0">
                    <Video className="w-5 h-5 mb-1" />
                    Baris Video {slot} Kosong
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-display font-bold text-slate-900 text-sm">
                    Video Iklan Baris {slot}
                    {item?.brandName ? ` · ${item.brandName}` : ''}
                  </p>
                  {item ? (
                    <div className="space-y-0.5 text-xs">
                      <p className="text-emerald-700 font-mono font-semibold tabular-nums">
                        Aktif (Full-Screen · Suara Otomatis) · {Math.round(item.durationSeconds)} detik ·{' '}
                        {formatBytes(item.fileSizeBytes)}
                      </p>
                      <p className="text-slate-600 font-medium tabular-nums">
                        Paket {item.packageMonths || 3} Bulan
                        {item.expiresAt
                          ? ` · Berlaku s/d ${formatDateId(item.expiresAt)}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Utama 1080×1920 px (9:16 Portrait Full-Screen), mendukung 16:9 &amp; 1:1 · MP4/WebM maks 60 detik.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Mengunggah...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      {item ? 'Perpanjang / Ganti' : 'Upload Video'}
                    </>
                  )}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={isUploading}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleUploadVideoSlot(slot, f);
                    }}
                  />
                </label>

                {item && (
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDeleteVideoSlot(slot)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderBannerSlots = () => (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-200">
        <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-[#1D63DC]" />
          Baris 1–10 · Upload Gambar Banner Iklan
        </h3>
        <span className="text-xs text-slate-600">
          Otomatis tampil bergantian di seluruh halaman menu konsumen
        </span>
      </div>

      <div className="space-y-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => {
          const item = bannerBySlot.get(slot);
          const isUploading = uploadingBannerSlot === slot;
          const isDeleting = deletingBannerSlot === slot;

          return (
            <div
              key={slot}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#1D63DC] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  #{slot}
                </div>

                {item ? (
                  <img
                    src={item.imageUrl}
                    alt={`Banner Iklan Baris ${slot}`}
                    className="w-full sm:w-52 aspect-[16/7] rounded-xl bg-slate-100 object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-full sm:w-52 aspect-[16/7] rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-xs text-slate-400 shrink-0">
                    <ImageIcon className="w-5 h-5 mb-1" />
                    Baris Banner {slot} Kosong
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-display font-bold text-slate-900 text-sm">
                    Banner Gambar Baris {slot}
                    {item?.brandName ? ` · ${item.brandName}` : ''}
                  </p>
                  {item ? (
                    <div className="space-y-0.5 text-xs">
                      <p className="text-emerald-700 font-mono font-semibold tabular-nums">
                        Aktif di Semua Halaman Konsumen · {formatBytes(item.fileSizeBytes)}
                      </p>
                      <p className="text-slate-600 font-medium tabular-nums">
                        Paket {item.packageMonths || 3} Bulan
                        {item.expiresAt
                          ? ` · Berlaku s/d ${formatDateId(item.expiresAt)}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Format JPG, PNG, atau WebP (disarankan rasio melebar 16:6 / 16:9).
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Mengunggah...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      {item ? 'Perpanjang / Ganti' : 'Upload Banner'}
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={isUploading}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleUploadBannerSlot(slot, f);
                    }}
                  />
                </label>

                {item && (
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDeleteBannerSlot(slot)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-600 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0 text-xs font-mono font-semibold text-[#0F4C81] tabular-nums">
          <span>{videos.length}/10 Video</span>
          <span>·</span>
          <span>{banners.length}/10 Banner</span>
        </div>
      </div>

      {/* STEP 1: BRAND NAME & AD DURATION (1 / 3 / 6 / 12 MONTHS) + SUBMIT */}
      {step === 'brand_setup' ? (
        <form
          onSubmit={handleSubmitBrandSetup}
          className="bg-white rounded-3xl border border-sky-200/80 p-6 sm:p-8 space-y-6 shadow-xs"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#1D63DC] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Data Brand &amp; Durasi Iklan Berbayar
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                Masukkan nama brand dan pilih masa tayang iklan sebelum masuk ke menu upload Iklan Video &amp; Iklan Banner.
              </p>
            </div>
          </div>

          {setupError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              {setupError}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label
                htmlFor="ad-brand-name"
                className="block text-sm font-semibold text-slate-800 mb-2"
              >
                Nama Brand
              </label>
              <div className="relative">
                <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ad-brand-name"
                  type="text"
                  maxLength={80}
                  value={brandNameInput}
                  onChange={(e) => {
                    setBrandNameInput(e.target.value);
                    if (setupError) setSetupError('');
                  }}
                  placeholder="Contoh: Lactogen, Sweety, Cetaphil"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63DC]/30 focus:border-[#1D63DC]"
                  required
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-800 mb-2">
                Durasi Iklan
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BRAND_AD_DURATION_OPTIONS.map((opt) => {
                  const active = selectedPackageMonths === opt.months;
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => setSelectedPackageMonths(opt.months)}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1D63DC] border-[#1D63DC] text-white shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              Konten iklan yang diunggah akan aktif selama{' '}
              <strong className="tabular-nums">{selectedPackageMonths} bulan</strong>. Jika masa
              langganan brand berakhir dan tidak diperpanjang, iklan otomatis dihapus oleh sistem.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            {(videos.length > 0 || banners.length > 0) ? (
              <button
                type="button"
                onClick={() => {
                  setSetupError('');
                  setStep('upload_content');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Lihat Materi Iklan Aktif ({videos.length} Video · {banners.length} Banner)
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="min-h-[48px] px-8 py-3 rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-bold text-sm transition-colors cursor-pointer shadow-xs"
            >
              Submit
            </button>
          </div>
        </form>
      ) : (
        /* STEP 2: IKLAN VIDEO (10 BARIS) & IKLAN BANNER (10 BARIS) */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-sky-200/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => setStep('brand_setup')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 text-[#1D63DC] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                Ubah Brand / Durasi
              </button>

              <div className="text-slate-700">
                <span>Brand: </span>
                <strong className="text-slate-900">
                  {brandNameInput.trim() || 'Belum diisi'}
                </strong>
                <span className="mx-2 text-slate-300">|</span>
                <span>Durasi Iklan: </span>
                <strong className="text-[#0F4C81] tabular-nums">
                  {selectedPackageMonths} Bulan
                </strong>
              </div>
            </div>
          </div>

          {/* Menu Iklan Video (10 baris) & Menu Iklan Banner (10 baris) */}
          <div className="inline-flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setMediaTab('video')}
              className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                mediaTab === 'video' ? 'bg-[#1D63DC] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Film className="w-4 h-4" />
              Iklan Video ({videos.length}/10 Baris)
            </button>

            <button
              type="button"
              onClick={() => setMediaTab('banner')}
              className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                mediaTab === 'banner' ? 'bg-[#1D63DC] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              Iklan Banner ({banners.length}/10 Baris)
            </button>
          </div>

          {message && (
            <div
              className={`p-4 rounded-2xl border text-sm ${
                message.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {message.text}
            </div>
          )}

          {loading && videos.length === 0 && banners.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Memuat slot iklan berbayar...
            </div>
          ) : mediaTab === 'video' ? (
            <div className="space-y-8">
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm text-sky-950">
                Video iklan diputar <strong>full-screen bersuara</strong> sebanyak 2 kali pada alur konsumen:
                saat membuka Katalog (<strong>Skip Iklan</strong> setelah 5 detik) dan saat klik <strong>Submit Order</strong> (<strong>Skip Iklan</strong> setelah 10 detik). Rekomendasi utama: <strong>1080×1920 px (9:16 portrait)</strong>, mendukung <strong>16:9</strong> dan <strong>1:1</strong> tanpa terpotong.
              </div>
              {renderVideoSlots(
                [1, 2, 3, 4, 5],
                'Baris 1–5 · Video Iklan Masuk Katalog & Order (9:16 / 16:9 / 1:1)',
                'Diputar saat konsumen masuk Katalog (Skip 5 detik) & bergantian saat Submit Order'
              )}
              {renderVideoSlots(
                [6, 7, 8, 9, 10],
                'Baris 6–10 · Video Iklan Tambahan & Submit Order (9:16 / 16:9 / 1:1)',
                'Ikut antrean putar penuh bersuara saat Submit Order (Skip 10 detik) & rotasi Katalog'
              )}
            </div>
          ) : (
            renderBannerSlots()
          )}
        </div>
      )}
    </section>
  );
};
