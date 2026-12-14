import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  Save,
  Store,
  Tag,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse } from '../services/apiClient';
import {
  deleteDeveloperAdInFirestore,
  fetchDeveloperAdsFromFirestore,
  subscribeDeveloperAdsInFirestore,
  updateDeveloperAdTargetingInFirestore,
  upsertDeveloperAdInFirestore,
} from '../services/firestoreSync';
import {
  deleteDevAdBannerFromDevice,
  deleteDevAdVideoFromDevice,
  loadDeveloperDeviceSnapshot,
  saveDevAdBannerToDevice,
  saveDevAdVideoToDevice,
} from '../storage/developerDeviceDb';
import {
  DEFAULT_AD_SLOT_COUNT,
  type AdBannerRecord,
  type AdVideoRecord,
  type BusinessCategoryRecord,
  type StoreAdminRecord,
} from '../types';
import { normalizeAdBrandKey } from '../utils/adBrandUtils';
import { dispatchLocalStoreSync } from '../utils/storeSync';
import { useI18n } from '../i18n/I18nContext';
import { VIDEO_ADS_COPY } from '../i18n/dictionaries/videoAds';
import { localizeBusinessCategoryName } from '../i18n/businessCategories';

const MAX_DEVELOPER_AD_SLOTS = 200;

interface VideoAdsManagerProps {
  title: string;
  subtitle: string;
  stores?: StoreAdminRecord[];
  businessCategories?: BusinessCategoryRecord[];
  authToken?: string;
  onUnauthorized?: () => void;
  onAdsChanged?: () => void;
}

interface TargetingDraft {
  brandName: string;
  targetCategory: string;
  targetProvince: string;
  targetCity: string;
  targetStoreIds: number[];
}

const EMPTY_TARGETING: TargetingDraft = {
  brandName: '',
  targetCategory: '',
  targetProvince: '',
  targetCity: '',
  targetStoreIds: [],
};

function isLocalDevSession(authToken?: string): boolean {
  const clean = (authToken || '').trim();
  return !clean || clean === 'offline-dev' || clean.startsWith('firestore-');
}

function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca file media'));
    reader.readAsDataURL(file);
  });
}

function readVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    let timeoutId = 0;

    const cleanup = () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      video.onloadedmetadata = null;
      video.ondurationchange = null;
      video.ontimeupdate = null;
      video.onloadeddata = null;
      video.onerror = null;
      try {
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore
      }
      URL.revokeObjectURL(url);
    };

    const finishResolve = (dur: number) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(dur);
    };

    const finishReject = (msg: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(msg));
    };

    const trySettle = () => {
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finishResolve(dur);
        return true;
      }
      return false;
    };

    timeoutId = window.setTimeout(() => {
      if (trySettle()) return;
      if (video.readyState >= 1 && video.duration === Infinity) {
        finishResolve(1);
        return;
      }
      finishReject('Durasi video tidak dapat dibaca.');
    }, 8000);

    video.onloadedmetadata = () => {
      if (trySettle()) return;
      if (video.duration === Infinity) {
        try {
          video.currentTime = 1e7;
        } catch {
          // ignore
        }
      }
    };
    video.ondurationchange = trySettle;
    video.ontimeupdate = trySettle;
    video.onloadeddata = trySettle;
    video.onerror = () => finishReject('Format video tidak didukung. Gunakan MP4 atau WebM.');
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
  stores = [],
  businessCategories = DEFAULT_BUSINESS_CATEGORIES,
  authToken = '',
  onUnauthorized,
  onAdsChanged,
}) => {
  const { language, tr } = useI18n();
  const copy = VIDEO_ADS_COPY[language] || VIDEO_ADS_COPY.en;

  const [mediaTab, setMediaTab] = useState<'video' | 'banner'>('video');
  const [videos, setVideos] = useState<AdVideoRecord[]>([]);
  const [banners, setBanners] = useState<AdBannerRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [videoSlotCount, setVideoSlotCount] = useState(DEFAULT_AD_SLOT_COUNT);
  const [bannerSlotCount, setBannerSlotCount] = useState(DEFAULT_AD_SLOT_COUNT);

  const [targetingMap, setTargetingMap] = useState<Record<string, TargetingDraft>>({});
  const [expandedTargetingKey, setExpandedTargetingKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const onUnauthorizedRef = useRef(onUnauthorized);
  const onAdsChangedRef = useRef(onAdsChanged);
  onUnauthorizedRef.current = onUnauthorized;
  onAdsChangedRef.current = onAdsChanged;

  const hydrateFromRecords = useCallback(
    (nextVideos: AdVideoRecord[], nextBanners: AdBannerRecord[]) => {
      setVideos(nextVideos);
      setBanners(nextBanners);

      const maxV = nextVideos.reduce((m, v) => Math.max(m, v.slotNumber || 0), DEFAULT_AD_SLOT_COUNT);
      const maxB = nextBanners.reduce((m, b) => Math.max(m, b.slotNumber || 0), DEFAULT_AD_SLOT_COUNT);
      setVideoSlotCount((prev) => Math.min(MAX_DEVELOPER_AD_SLOTS, Math.max(prev, maxV)));
      setBannerSlotCount((prev) => Math.min(MAX_DEVELOPER_AD_SLOTS, Math.max(prev, maxB)));

      setTargetingMap((prev) => {
        const next = { ...prev };
        for (const v of nextVideos) {
          const key = `video:${v.slotNumber}`;
          if (!next[key]) {
            next[key] = {
              brandName: v.brandName || '',
              targetCategory: v.targetCategory || '',
              targetProvince: v.targetProvince || '',
              targetCity: v.targetCity || '',
              targetStoreIds: Array.isArray(v.targetStoreIds) ? v.targetStoreIds : [],
            };
          }
        }
        for (const b of nextBanners) {
          const key = `banner:${b.slotNumber}`;
          if (!next[key]) {
            next[key] = {
              brandName: b.brandName || '',
              targetCategory: b.targetCategory || '',
              targetProvince: b.targetProvince || '',
              targetCity: b.targetCity || '',
              targetStoreIds: Array.isArray(b.targetStoreIds) ? b.targetStoreIds : [],
            };
          }
        }
        return next;
      });
    },
    []
  );

  const loadAllAds = useCallback(async () => {
    setLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const canUseServer = !isLocalDevSession(authToken) && isOnlineNow;

      let serverVideos: AdVideoRecord[] = [];
      let serverBanners: AdBannerRecord[] = [];

      if (canUseServer) {
        try {
          const [vRes, bRes] = await Promise.all([
            fetch('/api/dev/ads/videos', {
              cache: 'no-store',
              headers: { Authorization: `Bearer ${authToken}` },
            }),
            fetch('/api/dev/ads/banners', {
              cache: 'no-store',
              headers: { Authorization: `Bearer ${authToken}` },
            }),
          ]);
          if (vRes.status === 401 || vRes.status === 403 || bRes.status === 401 || bRes.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const [vParsed, bParsed] = await Promise.all([
            safeParseJsonResponse<{ videos?: AdVideoRecord[] }>(vRes),
            safeParseJsonResponse<{ banners?: AdBannerRecord[] }>(bRes),
          ]);
          if (vRes.ok && vParsed.isJson) serverVideos = vParsed.data?.videos || [];
          if (bRes.ok && bParsed.isJson) serverBanners = bParsed.data?.banners || [];
        } catch {
          // Fallback to Firestore & local snapshot
        }
      }

      const [devSnap, fsAds] = await Promise.all([
        loadDeveloperDeviceSnapshot().catch(() => ({ videos: [], banners: [] })),
        isOnlineNow && isFirebaseConfigured
          ? fetchDeveloperAdsFromFirestore().catch(() => ({
              videos: [] as AdVideoRecord[],
              banners: [] as AdBannerRecord[],
            }))
          : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
      ]);

      const vMap = new Map<number, AdVideoRecord>();
      for (const v of devSnap.videos) vMap.set(v.slotNumber, v);
      for (const v of serverVideos) vMap.set(v.slotNumber, v);
      for (const v of fsAds.videos) vMap.set(v.slotNumber, v);

      const bMap = new Map<number, AdBannerRecord>();
      for (const b of devSnap.banners) bMap.set(b.slotNumber, b);
      for (const b of serverBanners) bMap.set(b.slotNumber, b);
      for (const b of fsAds.banners) bMap.set(b.slotNumber, b);

      hydrateFromRecords(
        Array.from(vMap.values()).sort((a, b) => a.slotNumber - b.slotNumber),
        Array.from(bMap.values()).sort((a, b) => a.slotNumber - b.slotNumber)
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, hydrateFromRecords]);

  useEffect(() => {
    void loadAllAds();
  }, [loadAllAds]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeDeveloperAdsInFirestore((payload) => {
      hydrateFromRecords(payload.videos, payload.banners);
      dispatchLocalStoreSync('ads', 0);
    });
  }, [hydrateFromRecords]);

  const getDraft = (kind: 'video' | 'banner', slot: number): TargetingDraft => {
    return targetingMap[`${kind}:${slot}`] || EMPTY_TARGETING;
  };

  const setDraftField = (
    kind: 'video' | 'banner',
    slot: number,
    patch: Partial<TargetingDraft>
  ) => {
    const key = `${kind}:${slot}`;
    setTargetingMap((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || EMPTY_TARGETING),
        ...patch,
      },
    }));
  };

  const handleUploadVideo = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);
    if (file.size > 100 * 1024 * 1024) {
      setMessage({ type: 'err', text: copy.errMaxVideoSize(slot) });
      return;
    }

    const key = `video:${slot}`;
    setBusyKey(key);
    try {
      const dur = await readVideoDurationSeconds(file);
      if (dur > 180.5) {
        throw new Error(copy.errMaxVideoDuration);
      }

      const draft = getDraft('video', slot);
      const bName = draft.brandName.trim() || copy.defaultSponsorName(slot);
      const bKey = normalizeAdBrandKey(undefined, bName);
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const now = new Date().toISOString();

      let uploaded: AdVideoRecord | null = null;
      if (!isLocalDevSession(authToken) && isOnlineNow) {
        const res = await fetch(`/api/dev/ads/upload/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'video/mp4',
            'x-duration-seconds': String(dur),
            'x-brand-name': encodeURIComponent(bName),
            'x-brand-key': encodeURIComponent(bKey),
            'x-target-category': encodeURIComponent(draft.targetCategory),
            'x-target-province': encodeURIComponent(draft.targetProvince),
            'x-target-city': encodeURIComponent(draft.targetCity),
            'x-target-store-ids': encodeURIComponent(draft.targetStoreIds.join(',')),
          },
          body: file,
        });
        const parsed = await safeParseJsonResponse<{ video?: AdVideoRecord; error?: string }>(res);
        if (res.status === 401 || res.status === 403) {
          onUnauthorizedRef.current?.();
          return;
        }
        if (parsed.isJson) {
          if (!res.ok || !parsed.data?.video) {
            throw new Error(parsed.data?.error ? tr(parsed.data.error) : copy.errUploadVideo);
          }
          uploaded = parsed.data.video;
        }
      }

      const dataUrl = !uploaded || file.size <= 3 * 1024 * 1024 ? await readBlobAsDataUrl(file) : '';
      const record: AdVideoRecord = uploaded || {
        id: `dev-v-${slot}`,
        ownerType: 'developer',
        storeId: null,
        slotNumber: slot,
        brandKey: bKey,
        brandName: bName,
        videoUrl: dataUrl || URL.createObjectURL(file),
        mimeType: file.type || 'video/mp4',
        durationSeconds: Math.round(dur),
        fileSizeBytes: file.size,
        targetCategory: draft.targetCategory,
        targetProvince: draft.targetProvince,
        targetCity: draft.targetCity,
        targetStoreIds: draft.targetStoreIds,
        createdAt: now,
        updatedAt: now,
      };

      await saveDevAdVideoToDevice(
        slot,
        file,
        record.mimeType,
        record.durationSeconds,
        {
          brandKey: bKey,
          brandName: bName,
          targetCategory: draft.targetCategory,
          targetProvince: draft.targetProvince,
          targetCity: draft.targetCity,
          targetStoreIds: draft.targetStoreIds,
        }
      ).catch(() => {});

      if (isFirebaseConfigured && isOnlineNow) {
        const fsPayload: AdVideoRecord = {
          ...record,
          videoUrl: uploaded?.videoUrl || dataUrl || record.videoUrl,
        };
        await upsertDeveloperAdInFirestore('video', fsPayload).catch(() => {});
      }

      setVideos((prev) => [...prev.filter((v) => v.slotNumber !== slot), record].sort((a, b) => a.slotNumber - b.slotNumber));
      setMessage({ type: 'ok', text: copy.okVideoUploaded(slot, bName) });
      onAdsChangedRef.current?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errUploadVideo });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadBanner = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);
    if (file.size > 15 * 1024 * 1024) {
      setMessage({ type: 'err', text: copy.errMaxBannerSize(slot) });
      return;
    }

    const key = `banner:${slot}`;
    setBusyKey(key);
    try {
      const draft = getDraft('banner', slot);
      const bName = draft.brandName.trim() || copy.defaultSponsorName(slot);
      const bKey = normalizeAdBrandKey(undefined, bName);
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const now = new Date().toISOString();

      let uploaded: AdBannerRecord | null = null;
      if (!isLocalDevSession(authToken) && isOnlineNow) {
        const res = await fetch(`/api/dev/ads/banners/upload/${slot}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': file.type || 'image/jpeg',
            'x-brand-name': encodeURIComponent(bName),
            'x-brand-key': encodeURIComponent(bKey),
            'x-target-category': encodeURIComponent(draft.targetCategory),
            'x-target-province': encodeURIComponent(draft.targetProvince),
            'x-target-city': encodeURIComponent(draft.targetCity),
            'x-target-store-ids': encodeURIComponent(draft.targetStoreIds.join(',')),
          },
          body: file,
        });
        const parsed = await safeParseJsonResponse<{ banner?: AdBannerRecord; error?: string }>(res);
        if (res.status === 401 || res.status === 403) {
          onUnauthorizedRef.current?.();
          return;
        }
        if (parsed.isJson) {
          if (!res.ok || !parsed.data?.banner) {
            throw new Error(parsed.data?.error ? tr(parsed.data.error) : copy.errUploadBanner);
          }
          uploaded = parsed.data.banner;
        }
      }

      const dataUrl = await readBlobAsDataUrl(file);
      const record: AdBannerRecord = uploaded || {
        id: `dev-b-${slot}`,
        ownerType: 'developer',
        storeId: null,
        slotNumber: slot,
        brandKey: bKey,
        brandName: bName,
        imageUrl: dataUrl,
        mimeType: file.type || 'image/jpeg',
        fileSizeBytes: file.size,
        targetCategory: draft.targetCategory,
        targetProvince: draft.targetProvince,
        targetCity: draft.targetCity,
        targetStoreIds: draft.targetStoreIds,
        createdAt: now,
        updatedAt: now,
      };

      await saveDevAdBannerToDevice(
        slot,
        file,
        record.mimeType,
        {
          brandKey: bKey,
          brandName: bName,
          targetCategory: draft.targetCategory,
          targetProvince: draft.targetProvince,
          targetCity: draft.targetCity,
          targetStoreIds: draft.targetStoreIds,
        }
      ).catch(() => {});

      if (isFirebaseConfigured && isOnlineNow) {
        await upsertDeveloperAdInFirestore('banner', { ...record, imageUrl: dataUrl || record.imageUrl }).catch(() => {});
      }

      setBanners((prev) => [...prev.filter((b) => b.slotNumber !== slot), record].sort((a, b) => a.slotNumber - b.slotNumber));
      setMessage({ type: 'ok', text: copy.okBannerUploaded(slot, bName) });
      onAdsChangedRef.current?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errUploadBanner });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveTargeting = async (kind: 'video' | 'banner', slot: number) => {
    const key = `${kind}:${slot}`;
    const existing =
      kind === 'video'
        ? videos.find((v) => v.slotNumber === slot)
        : banners.find((b) => b.slotNumber === slot);
    if (!existing) {
      setMessage({ type: 'err', text: copy.errUploadMediaFirst(slot) });
      return;
    }

    const draft = getDraft(kind, slot);
    const bName = draft.brandName.trim() || existing.brandName || copy.defaultSponsorName(slot);
    const bKey = normalizeAdBrandKey(existing.brandKey, bName);
    const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;

    setBusyKey(key);
    setMessage(null);
    try {
      if (!isLocalDevSession(authToken) && isOnlineNow) {
        const endpoint =
          kind === 'video'
            ? `/api/dev/ads/videos/${slot}/targeting`
            : `/api/dev/ads/banners/${slot}/targeting`;
        await fetch(endpoint, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            brandName: bName,
            targetCategory: draft.targetCategory,
            targetProvince: draft.targetProvince,
            targetCity: draft.targetCity,
            targetStoreIds: draft.targetStoreIds,
          }),
        }).catch(() => {});
      }

      if (isFirebaseConfigured && isOnlineNow) {
        await updateDeveloperAdTargetingInFirestore(kind, slot, bKey, {
          brandName: bName,
          targetCategory: draft.targetCategory,
          targetProvince: draft.targetProvince,
          targetCity: draft.targetCity,
          targetStoreIds: draft.targetStoreIds,
        }).catch(() => {});
      }

      const updatedFields = {
        brandName: bName,
        targetCategory: draft.targetCategory,
        targetProvince: draft.targetProvince,
        targetCity: draft.targetCity,
        targetStoreIds: draft.targetStoreIds,
        updatedAt: new Date().toISOString(),
      };

      if (kind === 'video') {
        setVideos((prev) =>
          prev.map((v) => (v.slotNumber === slot ? { ...v, ...updatedFields } : v))
        );
      } else {
        setBanners((prev) =>
          prev.map((b) => (b.slotNumber === slot ? { ...b, ...updatedFields } : b))
        );
      }

      setMessage({ type: 'ok', text: copy.okTargetSaved(slot) });
      onAdsChangedRef.current?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errSaveTarget });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteSlot = async (kind: 'video' | 'banner', slot: number) => {
    const key = `${kind}:${slot}`;
    const existing =
      kind === 'video'
        ? videos.find((v) => v.slotNumber === slot)
        : banners.find((b) => b.slotNumber === slot);
    const bKey = existing?.brandKey || 'default';
    const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;

    setBusyKey(key);
    setMessage(null);
    try {
      if (!isLocalDevSession(authToken) && isOnlineNow) {
        const endpoint =
          kind === 'video' ? `/api/dev/ads/videos/${slot}` : `/api/dev/ads/banners/${slot}`;
        await fetch(endpoint, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        }).catch(() => {});
      }
      if (isFirebaseConfigured && isOnlineNow) {
        await deleteDeveloperAdInFirestore(kind, slot, bKey).catch(() => {});
        if (bKey !== 'default') {
          await deleteDeveloperAdInFirestore(kind, slot, 'default').catch(() => {});
        }
      }
      if (kind === 'video') {
        await deleteDevAdVideoFromDevice(slot, bKey).catch(() => {});
        setVideos((prev) => prev.filter((v) => v.slotNumber !== slot));
      } else {
        await deleteDevAdBannerFromDevice(slot, bKey).catch(() => {});
        setBanners((prev) => prev.filter((b) => b.slotNumber !== slot));
      }
      setMessage({ type: 'ok', text: copy.okSlotDeleted(kind, slot) });
      onAdsChangedRef.current?.();
    } finally {
      setBusyKey(null);
    }
  };

  const activeSlots = useMemo(() => {
    const count = mediaTab === 'video' ? videoSlotCount : bannerSlotCount;
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [mediaTab, videoSlotCount, bannerSlotCount]);

  const toggleStoreTarget = (kind: 'video' | 'banner', slot: number, targetStoreId: number) => {
    const draft = getDraft(kind, slot);
    const exists = draft.targetStoreIds.includes(targetStoreId);
    const nextIds = exists
      ? draft.targetStoreIds.filter((id) => id !== targetStoreId)
      : [...draft.targetStoreIds, targetStoreId];
    setDraftField(kind, slot, { targetStoreIds: nextIds });
  };

  return (
    <section className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-7 space-y-6 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-sky-100 pb-5">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">{title}</h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMediaTab('video')}
            className={`min-h-[42px] px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
              mediaTab === 'video'
                ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B]'
                : 'bg-[#F0F9FF] border border-sky-200 text-[#475569]'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>{copy.videoTab(videos.length, videoSlotCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => setMediaTab('banner')}
            className={`min-h-[42px] px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
              mediaTab === 'banner'
                ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B]'
                : 'bg-[#F0F9FF] border border-sky-200 text-[#475569]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>{copy.bannerTab(banners.length, bannerSlotCount)}</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-center gap-2 font-semibold ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {loading && videos.length === 0 && banners.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#475569]">
          <Loader2 className="w-6 h-6 animate-spin text-[#0284C7] mx-auto mb-2" />
          {copy.loadingSlots}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {activeSlots.map((slot) => {
            const key = `${mediaTab}:${slot}`;
            const isBusy = busyKey === key;
            const draft = getDraft(mediaTab, slot);
            const isTargetOpen = expandedTargetingKey === key;
            const videoRec = mediaTab === 'video' ? videos.find((v) => v.slotNumber === slot) : null;
            const bannerRec =
              mediaTab === 'banner' ? banners.find((b) => b.slotNumber === slot) : null;
            const hasMedia = Boolean(videoRec || bannerRec);

            const targetSummaryParts = [
              draft.targetCategory
                ? localizeBusinessCategoryName(draft.targetCategory, language)
                : copy.allCategories,
              draft.targetProvince || copy.allProvinces,
              draft.targetCity || '',
              draft.targetStoreIds.length > 0
                ? copy.nSelectedStores(draft.targetStoreIds.length)
                : '',
            ].filter(Boolean);

            return (
              <article
                key={key}
                className="rounded-3xl border border-sky-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-9 h-9 rounded-2xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                        {mediaTab === 'video' ? (
                          <Film className="w-4 h-4" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                      </span>
                      <div>
                        <h3 className="font-display font-extrabold text-sm text-[#1E293B]">
                          {mediaTab === 'video' ? copy.videoSlotTitle(slot) : copy.bannerSlotTitle(slot)}
                        </h3>
                        <p className="text-[11px] text-[#475569]">
                          {videoRec
                            ? copy.activeVideoMeta(
                                videoRec.durationSeconds,
                                formatBytes(videoRec.fileSizeBytes)
                              )
                            : bannerRec
                              ? copy.activeBannerMeta(formatBytes(bannerRec.fileSizeBytes))
                              : copy.emptySlotMeta}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedTargetingKey(isTargetOpen ? null : key)}
                      className="min-h-[34px] px-3 py-1 rounded-full bg-white border border-sky-200 hover:bg-[#E0F2FE] text-xs font-bold text-[#0369A1] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{isTargetOpen ? copy.closeTarget : copy.setTarget}</span>
                    </button>
                  </div>

                  {/* Preview */}
                  {videoRec && (
                    <video
                      src={videoRec.videoUrl}
                      controls
                      preload="metadata"
                      className="w-full max-h-48 rounded-2xl bg-slate-900 border border-sky-200"
                    />
                  )}
                  {bannerRec && (
                    <img
                      src={bannerRec.imageUrl}
                      alt={copy.bannerSlotTitle(slot)}
                      className="w-full h-36 object-contain rounded-2xl bg-white border border-sky-200 p-1"
                    />
                  )}

                  {/* Quick Sponsor Name + Target Summary */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-1">
                      {copy.brandLabel}
                    </label>
                    <input
                      type="text"
                      value={draft.brandName}
                      onChange={(e) => setDraftField(mediaTab, slot, { brandName: e.target.value })}
                      placeholder={copy.brandPlaceholder}
                      className="w-full min-h-[40px] px-3.5 rounded-xl border border-sky-200 bg-white text-xs sm:text-sm text-[#1E293B]"
                    />
                  </div>

                  <div className="rounded-2xl bg-white border border-sky-100 px-3 py-2 text-[11px] text-[#475569] flex flex-wrap items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                    <span className="font-semibold text-[#1E293B]">{copy.targetPrefix}</span>
                    <span>{targetSummaryParts.join(' · ')}</span>
                  </div>

                  {/* Expandable Targeting Panel */}
                  {isTargetOpen && (
                    <div className="rounded-2xl bg-white border border-sky-200 p-3.5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                            {copy.categoryLabel}
                          </label>
                          <select
                            value={draft.targetCategory}
                            onChange={(e) =>
                              setDraftField(mediaTab, slot, { targetCategory: e.target.value })
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl border border-sky-200 bg-[#F8FAFC] text-xs text-[#1E293B]"
                          >
                            <option value="">{copy.allCategories}</option>
                            {businessCategories.map((cat) => (
                              <option key={cat.id} value={cat.name}>
                                {localizeBusinessCategoryName(cat.name, language)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                            {copy.provinceLabel}
                          </label>
                          <select
                            value={draft.targetProvince}
                            onChange={(e) =>
                              setDraftField(mediaTab, slot, { targetProvince: e.target.value })
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl border border-sky-200 bg-[#F8FAFC] text-xs text-[#1E293B]"
                          >
                            <option value="">{copy.allProvinces}</option>
                            {INDONESIA_PROVINCES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                          {copy.cityLabel}
                        </label>
                        <input
                          type="text"
                          value={draft.targetCity}
                          onChange={(e) =>
                            setDraftField(mediaTab, slot, { targetCity: e.target.value })
                          }
                          placeholder={copy.cityPlaceholder}
                          className="w-full min-h-[38px] px-3 rounded-xl border border-sky-200 bg-[#F8FAFC] text-xs text-[#1E293B]"
                        />
                      </div>

                      {stores.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold text-[#1E293B] mb-1.5 flex items-center gap-1">
                            <Store className="w-3.5 h-3.5 text-[#0284C7]" />
                            {copy.specificStoresLabel}
                          </p>
                          <div className="max-h-32 overflow-y-auto rounded-xl border border-sky-100 bg-[#F8FAFC] p-2 space-y-1">
                            {stores.map((st) => {
                              const checked = draft.targetStoreIds.includes(st.id);
                              return (
                                <label
                                  key={st.id}
                                  className="flex items-center gap-2 text-xs text-[#1E293B] cursor-pointer py-0.5"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleStoreTarget(mediaTab, slot, st.id)}
                                    className="w-3.5 h-3.5 accent-[#0284C7]"
                                  />
                                  <span>
                                    {st.name}
                                    {st.city ? ` (${st.city})` : ''}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {hasMedia && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveTargeting(mediaTab, slot)}
                            className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {copy.saveTargetBtn}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Upload & Delete Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-100">
                  <label
                    className={`min-h-[42px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring ${
                      isBusy ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {isBusy
                        ? copy.uploadingBtn
                        : hasMedia
                          ? mediaTab === 'video'
                            ? copy.replaceVideoBtn
                            : copy.replaceBannerBtn
                          : mediaTab === 'video'
                            ? copy.uploadVideoBtn
                            : copy.uploadBannerBtn}
                    </span>
                    <input
                      type="file"
                      accept={
                        mediaTab === 'video'
                          ? 'video/mp4,video/webm,video/quicktime'
                          : 'image/png,image/jpeg,image/webp'
                      }
                      disabled={isBusy}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (mediaTab === 'video') {
                          void handleUploadVideo(slot, file);
                        } else {
                          void handleUploadBanner(slot, file);
                        }
                      }}
                    />
                  </label>

                  {hasMedia && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteSlot(mediaTab, slot)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {copy.deleteBtn}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dynamic Add Slot Button (up to 200 slots) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-100">
        <p className="text-xs text-[#475569]">
          {copy.activeSlotsSummary(
            mediaTab === 'video' ? videoSlotCount : bannerSlotCount,
            MAX_DEVELOPER_AD_SLOTS
          )}
        </p>
        {(mediaTab === 'video' ? videoSlotCount : bannerSlotCount) < MAX_DEVELOPER_AD_SLOTS && (
          <button
            type="button"
            onClick={() => {
              if (mediaTab === 'video') {
                setVideoSlotCount((n) => Math.min(MAX_DEVELOPER_AD_SLOTS, n + 1));
              } else {
                setBannerSlotCount((n) => Math.min(MAX_DEVELOPER_AD_SLOTS, n + 1));
              }
            }}
            className="min-h-[44px] px-5 py-2 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-300 text-[#0369A1] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
          >
            <Plus className="w-4 h-4" />
            {copy.addSlotBtn}
          </button>
        )}
      </div>
    </section>
  );
};
