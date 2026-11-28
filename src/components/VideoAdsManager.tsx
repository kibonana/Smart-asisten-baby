import React, { useCallback, useEffect, useState } from 'react';
import { Film, Image as ImageIcon, Loader2, Trash2, Upload, Video } from 'lucide-react';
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
  const [mediaTab, setMediaTab] = useState<AdMediaTab>('video');
  const [videos, setVideos] = useState<AdVideoRecord[]>([]);
  const [banners, setBanners] = useState<AdBannerRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [uploadingVideoSlot, setUploadingVideoSlot] = useState<number | null>(null);
  const [deletingVideoSlot, setDeletingVideoSlot] = useState<number | null>(null);
  const [uploadingBannerSlot, setUploadingBannerSlot] = useState<number | null>(null);
  const [deletingBannerSlot, setDeletingBannerSlot] = useState<number | null>(null);

  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAllAds = useCallback(async () => {
    setLoading(true);
    try {
      if (storageMode === 'device') {
        if (!storeId) {
          setVideos([]);
          setBanners([]);
          return;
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

      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung di perangkat.');
        await saveDeviceAdVideo(storeId, slot, file, file.type || 'video/mp4', duration);
        if (authToken && authToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine)) {
          fetch(`/api/staff/ads/upload/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'video/mp4',
              'X-Duration-Seconds': String(duration.toFixed(1)),
            },
            body: file,
          }).catch(() => {});
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration);
      } else {
        const res = await fetch(`${videoUploadEndpointBase}/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'video/mp4',
            'X-Duration-Seconds': String(duration.toFixed(1)),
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
          await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration).catch(() => {});
        }
      }

      setMessage({
        type: 'ok',
        text: `Video Baris ${slot} (${Math.round(duration)} detik) berhasil diunggah dan langsung aktif di beranda rasio 16:9 dengan suara otomatis.`,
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
        if (authToken && authToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine)) {
          fetch(`/api/staff/ads/videos/${slot}`, {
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
      if (storageMode === 'device') {
        if (!storeId) throw new Error('Toko belum terhubung di perangkat.');
        await saveDeviceAdBanner(storeId, slot, file, file.type || 'image/jpeg');
        if (authToken && authToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine)) {
          fetch(`/api/staff/ads/banners/upload/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'image/jpeg',
            },
            body: file,
          }).catch(() => {});
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg');
      } else {
        const res = await fetch(`${bannerUploadEndpointBase}/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'image/jpeg',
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
          await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg').catch(() => {});
        }
      }

      setMessage({
        type: 'ok',
        text: `Banner Baris ${slot} berhasil diunggah dan otomatis tampil di bagian paling bawah beranda.`,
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
        if (authToken && authToken !== 'offline-staff' && (typeof navigator === 'undefined' || navigator.onLine)) {
          fetch(`/api/staff/ads/banners/${slot}`, {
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
                    className="w-full sm:w-52 aspect-video rounded-xl bg-slate-900 object-cover border border-slate-200 shrink-0"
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
                  </p>
                  {item ? (
                    <p className="text-xs text-emerald-700 font-mono font-semibold">
                      Aktif di Beranda (16:9 · Suara Otomatis) · {Math.round(item.durationSeconds)}{' '}
                      detik · {formatBytes(item.fileSizeBytes)}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Format MP4/WebM, rasio 16:9, durasi maksimal 60 detik.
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
                      {item ? 'Ganti Video' : 'Upload Video'}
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
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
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
          Otomatis tampil bergantian di beranda tampilan paling bawah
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
                  </p>
                  {item ? (
                    <p className="text-xs text-emerald-700 font-mono font-semibold">
                      Aktif di Beranda Paling Bawah · {formatBytes(item.fileSizeBytes)}
                    </p>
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
                      {item ? 'Ganti Banner' : 'Upload Banner'}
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
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-mono font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 px-3 py-1.5 rounded-xl">
            {videos.length}/10 Video
          </span>
          <span className="text-xs font-mono font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 px-3 py-1.5 rounded-xl">
            {banners.length}/10 Banner
          </span>
        </div>
      </div>

      {/* Bundled 10 Video + 10 Banner Selector */}
      <div className="inline-flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setMediaTab('video')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            mediaTab === 'video' ? 'bg-[#1D63DC] text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Film className="w-4 h-4" />
          Iklan Video ({videos.length}/10)
        </button>

        <button
          type="button"
          onClick={() => setMediaTab('banner')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            mediaTab === 'banner' ? 'bg-[#1D63DC] text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          Iklan Gambar Banner ({banners.length}/10)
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
          {renderVideoSlots(
            [1, 2, 3, 4, 5],
            'Baris 1–5 · Video Iklan Atas Beranda (16:9)',
            'Diputar otomatis bersuara & bergantian di bagian atas beranda'
          )}
          {renderVideoSlots(
            [6, 7, 8, 9, 10],
            'Baris 6–10 · Video Iklan Bawah Beranda (16:9)',
            'Diputar otomatis bersuara & bergantian di bagian bawah hero'
          )}
        </div>
      ) : (
        renderBannerSlots()
      )}
    </section>
  );
};
