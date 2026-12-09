import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { BRAND_AD_DURATION_OPTIONS } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse } from '../services/apiClient';
import {
  deleteDeveloperAdBrandInFirestore,
  deleteDeveloperAdInFirestore,
  deleteStoreAdBrandInFirestore,
  deleteStoreAdInFirestore,
  fetchDeveloperAdsFromFirestore,
  fetchStoreAdsFromFirestore,
  subscribeDeveloperAdsInFirestore,
  subscribeStoreAdsInFirestore,
  upsertDeveloperAdBrandSettingsInFirestore,
  upsertDeveloperAdInFirestore,
  upsertStoreAdBrandSettingsInFirestore,
  upsertStoreAdInFirestore,
} from '../services/firestoreSync';
import {
  deleteDeviceAdBanner,
  deleteDeviceAdBrandCampaign,
  deleteDeviceAdVideo,
  listDeviceAdBanners,
  listDeviceAdBrandCampaigns,
  listDeviceAdVideos,
  saveDeviceAdBanner,
  saveDeviceAdBrandCampaign,
  saveDeviceAdVideo,
} from '../storage/deviceStoreDb';
import {
  deleteDevAdBannerFromDevice,
  deleteDevAdBrandCampaignFromDevice,
  deleteDevAdVideoFromDevice,
  loadDeveloperDeviceSnapshot,
  saveDevAdBannerToDevice,
  saveDevAdBrandCampaignToDevice,
  saveDevAdVideoToDevice,
} from '../storage/developerDeviceDb';
import {
  MAX_AD_BRANDS,
  type AdBannerRecord,
  type AdBrandCampaignSummary,
  type AdVideoRecord,
} from '../types';
import {
  computeAdExpiryIsoClient,
  makeNextDefaultBrandName,
  normalizeAdBrandKey,
  resolveRecordBrandKey,
  summarizeAdBrandCampaigns,
} from '../utils/adBrandUtils';
import { dispatchLocalStoreSync } from '../utils/storeSync';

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

interface AdsCopy {
  errBrandRequired: string;
  errMaxBrandsReached: (max: number) => string;
  errUnreadableDuration: string;
  errUnsupportedVideo: string;
  errLoadVideos: string;
  errLoadBanners: string;
  errLoadMedia: string;
  errStoreNotBound: string;
  errVideoMaxSize: (slot: number) => string;
  errVideoMaxDuration: (slot: number, secs: number) => string;
  errVideoSync: string;
  errVideoUpload: string;
  okVideoUploaded: (slot: number, brand: string, durLabel: string) => string;
  okVideoDeleted: (slot: number) => string;
  errVideoDelete: string;
  errBannerMaxSize: (slot: number) => string;
  errBannerSync: string;
  errBannerUpload: string;
  okBannerUploaded: (slot: number, brand: string, durLabel: string) => string;
  okBannerDeleted: (slot: number) => string;
  errBannerDelete: string;
  okBrandSaved: (brand: string, durLabel: string, activeCount: number, max: number) => string;
  errBrandSave: string;
  okBrandDeleted: (brand: string) => string;
  errBrandDelete: string;
  videoSlotEmpty: (slot: number) => string;
  videoSlotTitle: (slot: number) => string;
  videoActiveMeta: (secs: number, size: string) => string;
  packageLabel: (durLabel: string) => string;
  validUntil: (dateStr: string) => string;
  videoSlotHint: string;
  uploading: string;
  renewOrReplace: string;
  uploadVideo: string;
  deleteBtn: string;
  bannerSectionTitle: string;
  bannerSectionHint: string;
  bannerAlt: (slot: number) => string;
  bannerSlotEmpty: (slot: number) => string;
  bannerSlotTitle: (slot: number) => string;
  bannerActiveMeta: (size: string) => string;
  bannerSlotHint: string;
  uploadBanner: string;
  countVideo: string;
  countBanner: string;
  brandLabel: string;
  brandPlaceholder: string;
  durationLabel: string;
  durationNoticePre: string;
  durationNoticePost: string;
  loadingSlots: string;
  videoSectionTitle: string;
  videoSectionHint: string;
  videoInfoPre: string;
  videoInfoStrong1: string;
  videoInfoMid1: string;
  videoInfoSkip1: string;
  videoInfoMid2: string;
  videoInfoOrderBtn: string;
  videoInfoSkip2: string;
  videoInfoMid3: string;
  videoInfoRatio1: string;
  videoInfoMid4: string;
  videoInfoRatio2: string;
  videoInfoMid5: string;
  videoInfoRatio3: string;
  videoInfoPost: string;
  sec15Title: string;
  sec610Title: string;
  multiBrandHeader: (count: number, max: number) => string;
  multiBrandHint: string;
  addNewBrandBtn: string;
  newBrandDraftBadge: string;
  deleteBrandBtn: string;
  confirmDeleteBrandBtn: string;
  cancelBtn: string;
  saveBrandBtn: string;
  savingBrandBtn: string;
  saveFooterHint: string;
  stepBadge1: string;
  stepBadge2: string;
  stepBadge3: string;
  stepBadge4: string;
  stepBadge5: string;
}

const ADS_COPY: Record<AppLanguage, AdsCopy> = {
  id: {
    errBrandRequired: 'Nama brand wajib diisi terlebih dahulu sebelum upload atau simpan.',
    errMaxBrandsReached: (max) =>
      `Batas maksimal ${max} brand iklan aktif tercapai. Pilih salah satu brand yang ada untuk mengedit atau hapus brand lama terlebih dahulu.`,
    errUnreadableDuration: 'Durasi video tidak dapat dibaca.',
    errUnsupportedVideo: 'Format video tidak didukung browser. Gunakan MP4 atau WebM.',
    errLoadVideos: 'Gagal memuat video iklan.',
    errLoadBanners: 'Gagal memuat banner iklan.',
    errLoadMedia: 'Gagal memuat media iklan.',
    errStoreNotBound: 'Toko belum terhubung di perangkat.',
    errVideoMaxSize: (slot) => `Video Baris ${slot}: Ukuran file maksimal 100 MB.`,
    errVideoMaxDuration: () => 'Durasi video iklan maksimal adalah 3 menit (180 detik)!',
    errVideoSync: 'Gagal menyinkronkan video iklan ke server.',
    errVideoUpload: 'Gagal mengunggah video.',
    okVideoUploaded: (slot, brand, durLabel) =>
      `Video Baris ${slot}${brand ? ` (${brand})` : ''} paket ${durLabel} langsung aktif dan siap diputar!`,
    okVideoDeleted: (slot) => `Video Baris ${slot} dihapus.`,
    errVideoDelete: 'Gagal menghapus video.',
    errBannerMaxSize: (slot) => `Banner Baris ${slot}: Ukuran gambar maksimal 15 MB.`,
    errBannerSync: 'Gagal menyinkronkan banner iklan ke server.',
    errBannerUpload: 'Gagal mengunggah gambar banner.',
    okBannerUploaded: (slot, brand, durLabel) =>
      `Banner Baris ${slot}${brand ? ` (${brand})` : ''} paket ${durLabel} langsung tampil di katalog konsumen!`,
    okBannerDeleted: (slot) => `Banner Baris ${slot} dihapus.`,
    errBannerDelete: 'Gagal menghapus banner.',
    okBrandSaved: (brand, durLabel, activeCount, max) =>
      `Settingan iklan brand "${brand}" (${durLabel}) berhasil disimpan! (${activeCount}/${max} brand aktif)`,
    errBrandSave: 'Gagal menyimpan settingan iklan brand.',
    okBrandDeleted: (brand) => `Kampanye iklan brand "${brand}" dihapus.`,
    errBrandDelete: 'Gagal menghapus kampanye brand.',
    videoSlotEmpty: (slot) => `Baris Video ${slot} Kosong`,
    videoSlotTitle: (slot) => `Video Iklan Baris ${slot}`,
    videoActiveMeta: (secs, size) => `Aktif · ${secs} detik · ${size}`,
    packageLabel: (durLabel) => `Paket ${durLabel}`,
    validUntil: (dateStr) => ` · Berlaku s/d ${dateStr}`,
    videoSlotHint: 'MP4/WebM maks 3 menit (180 detik) · 9:16, 16:9 atau 1:1.',
    uploading: 'Mengunggah...',
    renewOrReplace: 'Ganti Video',
    uploadVideo: 'Upload Video',
    deleteBtn: 'Hapus',
    bannerSectionTitle: '10 Baris Upload Iklan Banner',
    bannerSectionHint: 'Otomatis tampil bergantian di seluruh halaman konsumen',
    bannerAlt: (slot) => `Banner Iklan Baris ${slot}`,
    bannerSlotEmpty: (slot) => `Baris Banner ${slot} Kosong`,
    bannerSlotTitle: (slot) => `Banner Gambar Baris ${slot}`,
    bannerActiveMeta: (size) => `Aktif di Semua Halaman · ${size}`,
    bannerSlotHint: 'Format JPG, PNG, atau WebP (disarankan rasio melebar 16:6 / 16:9).',
    uploadBanner: 'Upload Banner',
    countVideo: 'Video',
    countBanner: 'Banner',
    brandLabel: 'Nama Brand',
    brandPlaceholder: 'Contoh: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Durasi Berlangganan (Berapa Bulan)',
    durationNoticePre: 'Konten iklan brand ini akan tayang aktif selama ',
    durationNoticePost:
      '. Anda bisa menyimpan hingga 10 brand aktif berbeda secara bersamaan tanpa menimpa brand sebelumnya.',
    loadingSlots: 'Memuat slot iklan berbayar...',
    videoSectionTitle: '10 Baris Upload Iklan Video',
    videoSectionHint: 'Pratinjau langsung muncul seketika setelah upload baris 1–10',
    videoInfoPre: 'Video iklan diputar ',
    videoInfoStrong1: 'full-screen bersuara',
    videoInfoMid1: ' saat konsumen masuk belanja & membuka Rincian Orderan (tombol ',
    videoInfoSkip1: 'Skip Iklan',
    videoInfoMid2: ' aktif setelah 5 detik tanpa menutup paksa video; atau saat ',
    videoInfoOrderBtn: 'Submit Order',
    videoInfoSkip2: 'Skip Iklan',
    videoInfoMid3: ' setelah 10 detik). Mendukung ',
    videoInfoRatio1: '9:16',
    videoInfoMid4: ', ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' & ',
    videoInfoRatio3: '1:1',
    videoInfoPost: '.',
    sec15Title: 'Baris 1–5 · Video Utama',
    sec610Title: 'Baris 6–10 · Video Tambahan',
    multiBrandHeader: (count, max) => `Brand Iklan Aktif (${count}/${max} Brand)`,
    multiBrandHint: 'Pilih brand di bawah untuk edit atau tambah brand baru hingga maksimal 10 brand.',
    addNewBrandBtn: 'Tambah Brand Baru',
    newBrandDraftBadge: 'Draft Brand Baru',
    deleteBrandBtn: 'Hapus Brand Ini',
    confirmDeleteBrandBtn: 'Konfirmasi Hapus Brand',
    cancelBtn: 'Batal',
    saveBrandBtn: 'Save Settingan Iklan',
    savingBrandBtn: 'Menyimpan Settingan...',
    saveFooterHint: 'Menyimpan nama brand, durasi langganan & seluruh video/banner brand aktif ini tanpa menimpa brand lain.',
    stepBadge1: '1. Nama Brand',
    stepBadge2: '2. Durasi Berlangganan',
    stepBadge3: '3. 10 Baris Upload Iklan Video',
    stepBadge4: '4. 10 Baris Upload Iklan Banner',
    stepBadge5: '5. Simpan Settingan Iklan',
  },
  zh: {
    errBrandRequired: '请先填写品牌名称后再上传或保存。',
    errMaxBrandsReached: (max) => `已达最多 ${max} 个同时在线广告品牌上限，请编辑现有品牌或先删除旧品牌。`,
    errUnreadableDuration: '无法读取视频时长。',
    errUnsupportedVideo: '浏览器不支持该视频格式，请使用 MP4 或 WebM。',
    errLoadVideos: '加载视频广告失败。',
    errLoadBanners: '加载横幅广告失败。',
    errLoadMedia: '加载广告媒体失败。',
    errStoreNotBound: '设备尚未绑定门店。',
    errVideoMaxSize: (slot) => `第 ${slot} 行视频：文件大小不得超过 100 MB。`,
    errVideoMaxDuration: (slot, secs) => `广告视频最长 3 分钟（180 秒）！（第 ${slot} 行：${secs} 秒）`,
    errVideoSync: '同步视频广告到服务器失败。',
    errVideoUpload: '上传视频失败。',
    okVideoUploaded: (slot, brand, durLabel) => `第 ${slot} 行视频${brand ? `（${brand}）` : ''}（${durLabel}）上传成功，已立即生效！`,
    okVideoDeleted: (slot) => `第 ${slot} 行视频已删除。`,
    errVideoDelete: '删除视频失败。',
    errBannerMaxSize: (slot) => `第 ${slot} 行横幅：图片不得超过 15 MB。`,
    errBannerSync: '同步横幅广告到服务器失败。',
    errBannerUpload: '上传横幅图片失败。',
    okBannerUploaded: (slot, brand, durLabel) => `第 ${slot} 行横幅${brand ? `（${brand}）` : ''}（${durLabel}）上传成功，已在顾客端轮播！`,
    okBannerDeleted: (slot) => `第 ${slot} 行横幅已删除。`,
    errBannerDelete: '删除横幅失败。',
    okBrandSaved: (brand, durLabel, activeCount, max) => `品牌“${brand}”（${durLabel}）广告设置已保存！（${activeCount}/${max} 个品牌活跃）`,
    errBrandSave: '保存品牌广告设置失败。',
    okBrandDeleted: (brand) => `已删除品牌“${brand}”的广告活动。`,
    errBrandDelete: '删除品牌广告活动失败。',
    videoSlotEmpty: (slot) => `第 ${slot} 行视频位空`,
    videoSlotTitle: (slot) => `第 ${slot} 行视频广告`,
    videoActiveMeta: (secs, size) => `活跃 · ${secs} 秒 · ${size}`,
    packageLabel: (durLabel) => `${durLabel}套餐`,
    validUntil: (dateStr) => ` · 有效期至 ${dateStr}`,
    videoSlotHint: 'MP4/WebM 最长 3 分钟（180 秒） · 支持 9:16、16:9 或 1:1。',
    uploading: '上传中...',
    renewOrReplace: '更换视频',
    uploadVideo: '上传视频',
    deleteBtn: '删除',
    bannerSectionTitle: '10 行横幅广告图片上传',
    bannerSectionHint: '自动在顾客端所有页面轮播展示',
    bannerAlt: (slot) => `第 ${slot} 行横幅广告`,
    bannerSlotEmpty: (slot) => `第 ${slot} 行横幅位空`,
    bannerSlotTitle: (slot) => `第 ${slot} 行图片横幅`,
    bannerActiveMeta: (size) => `全页面活跃 · ${size}`,
    bannerSlotHint: 'JPG、PNG 或 WebP 格式（建议 16:6 / 16:9 宽屏）。',
    uploadBanner: '上传横幅',
    countVideo: '视频',
    countBanner: '横幅',
    brandLabel: '品牌名称',
    brandPlaceholder: '例如：Lactogen、Sweety、Cetaphil',
    durationLabel: '订阅时长（月数）',
    durationNoticePre: '该品牌广告内容将持续上线 ',
    durationNoticePost: '。最多支持同时保存 10 个不同活跃品牌而互不覆盖。',
    loadingSlots: '正在加载付费广告位...',
    videoSectionTitle: '10 行视频广告上传',
    videoSectionHint: '第 1–10 行上传完成后立即显示预览',
    videoInfoPre: '视频广告将在顾客进入购物和打开订单详情页时以',
    videoInfoStrong1: '全屏有声模式',
    videoInfoMid1: '播放（5 秒后可点',
    videoInfoSkip1: '跳过广告',
    videoInfoMid2: '，到点不强制关闭；提交订单时点击 ',
    videoInfoOrderBtn: '提交订单',
    videoInfoSkip2: '跳过广告',
    videoInfoMid3: ' 10 秒可跳过）。支持 ',
    videoInfoRatio1: '9:16',
    videoInfoMid4: '、',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' 与 ',
    videoInfoRatio3: '1:1',
    videoInfoPost: '。',
    sec15Title: '第 1–5 行 · 主视频',
    sec610Title: '第 6–10 行 · 附加视频',
    multiBrandHeader: (count, max) => `活跃广告品牌（${count}/${max}）`,
    multiBrandHint: '点击下方品牌进行编辑，或新增品牌（最多 10 个）。',
    addNewBrandBtn: '新增品牌',
    newBrandDraftBadge: '新品牌草稿',
    deleteBrandBtn: '删除此品牌',
    confirmDeleteBrandBtn: '确认删除品牌',
    cancelBtn: '取消',
    saveBrandBtn: 'Save 广告设置',
    savingBrandBtn: '正在保存设置...',
    saveFooterHint: '保存品牌名称、订阅时长与全部视频/横幅，不会覆盖其他已保存品牌。',
    stepBadge1: '1. 品牌名称',
    stepBadge2: '2. 订阅时长',
    stepBadge3: '3. 10 行视频广告上传',
    stepBadge4: '4. 10 行横幅广告上传',
    stepBadge5: '5. 保存广告设置',
  },
  en: {
    errBrandRequired: 'Brand name is required before uploading or saving.',
    errMaxBrandsReached: (max) => `Maximum ${max} active ad brands reached. Edit an existing brand or delete an old one first.`,
    errUnreadableDuration: 'Unable to read video duration.',
    errUnsupportedVideo: 'Video format not supported by browser. Use MP4 or WebM.',
    errLoadVideos: 'Failed to load ad videos.',
    errLoadBanners: 'Failed to load ad banners.',
    errLoadMedia: 'Failed to load ad media.',
    errStoreNotBound: 'Store is not connected on this device.',
    errVideoMaxSize: (slot) => `Video Row ${slot}: Maximum file size is 100 MB.`,
    errVideoMaxDuration: (slot, secs) => `Max video ad duration is 3 minutes (180s)! (Row ${slot}: ${secs}s)`,
    errVideoSync: 'Failed to sync ad video to server.',
    errVideoUpload: 'Failed to upload video.',
    okVideoUploaded: (slot, brand, durLabel) => `Video Row ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) uploaded and immediately live!`,
    okVideoDeleted: (slot) => `Video Row ${slot} deleted.`,
    errVideoDelete: 'Failed to delete video.',
    errBannerMaxSize: (slot) => `Banner Row ${slot}: Maximum image size is 15 MB.`,
    errBannerSync: 'Failed to sync ad banner to server.',
    errBannerUpload: 'Failed to upload banner image.',
    okBannerUploaded: (slot, brand, durLabel) => `Banner Row ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) uploaded and immediately live!`,
    okBannerDeleted: (slot) => `Banner Row ${slot} deleted.`,
    errBannerDelete: 'Failed to delete banner.',
    okBrandSaved: (brand, durLabel, activeCount, max) => `Ad settings for "${brand}" (${durLabel}) saved! (${activeCount}/${max} active brands)`,
    errBrandSave: 'Failed to save brand ad settings.',
    okBrandDeleted: (brand) => `Ad campaign for brand "${brand}" deleted.`,
    errBrandDelete: 'Failed to delete brand campaign.',
    videoSlotEmpty: (slot) => `Video Row ${slot} Empty`,
    videoSlotTitle: (slot) => `Ad Video Row ${slot}`,
    videoActiveMeta: (secs, size) => `Active · ${secs}s · ${size}`,
    packageLabel: (durLabel) => `${durLabel} Plan`,
    validUntil: (dateStr) => ` · Valid until ${dateStr}`,
    videoSlotHint: 'MP4/WebM max 3 min (180s) · Supports 9:16, 16:9 or 1:1.',
    uploading: 'Uploading...',
    renewOrReplace: 'Replace Video',
    uploadVideo: 'Upload Video',
    deleteBtn: 'Delete',
    bannerSectionTitle: '10 Rows Ad Banner Upload',
    bannerSectionHint: 'Rotates automatically across all consumer pages',
    bannerAlt: (slot) => `Ad Banner Row ${slot}`,
    bannerSlotEmpty: (slot) => `Banner Row ${slot} Empty`,
    bannerSlotTitle: (slot) => `Image Banner Row ${slot}`,
    bannerActiveMeta: (size) => `Active Everywhere · ${size}`,
    bannerSlotHint: 'JPG, PNG, or WebP (recommended wide ratio 16:6 / 16:9).',
    uploadBanner: 'Upload Banner',
    countVideo: 'Videos',
    countBanner: 'Banners',
    brandLabel: 'Brand Name',
    brandPlaceholder: 'Example: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Subscription Duration (Months)',
    durationNoticePre: 'Ads for this brand will stay active for ',
    durationNoticePost: '. You can save up to 10 distinct active brands simultaneously without overwriting others.',
    loadingSlots: 'Loading paid ad slots...',
    videoSectionTitle: '10 Rows Ad Video Upload',
    videoSectionHint: 'Preview appears immediately after uploading rows 1–10',
    videoInfoPre: 'Ad videos play ',
    videoInfoStrong1: 'full-screen with sound',
    videoInfoMid1: ' when shoppers enter catalog & open Order Summary (',
    videoInfoSkip1: 'Skip Ad',
    videoInfoMid2: ' enabled after 5s without auto-closing; or on ',
    videoInfoOrderBtn: 'Submit Order',
    videoInfoSkip2: 'Skip Ad',
    videoInfoMid3: ' after 10s). Supports ',
    videoInfoRatio1: '9:16',
    videoInfoMid4: ', ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' & ',
    videoInfoRatio3: '1:1',
    videoInfoPost: '.',
    sec15Title: 'Rows 1–5 · Primary Videos',
    sec610Title: 'Rows 6–10 · Secondary Videos',
    multiBrandHeader: (count, max) => `Active Ad Brands (${count}/${max} Brands)`,
    multiBrandHint: 'Select a brand below to edit or add a new brand up to 10 simultaneously.',
    addNewBrandBtn: 'Add New Brand',
    newBrandDraftBadge: 'New Brand Draft',
    deleteBrandBtn: 'Delete This Brand',
    confirmDeleteBrandBtn: 'Confirm Delete Brand',
    cancelBtn: 'Cancel',
    saveBrandBtn: 'Save Ad Settings',
    savingBrandBtn: 'Saving Settings...',
    saveFooterHint: 'Saves brand name, subscription duration & all videos/banners for this brand without overwriting others.',
    stepBadge1: '1. Brand Name',
    stepBadge2: '2. Subscription Duration',
    stepBadge3: '3. 10 Rows Video Upload',
    stepBadge4: '4. 10 Rows Banner Upload',
    stepBadge5: '5. Save Ad Settings',
  },
  pt: {
    errBrandRequired: 'O nome da marca é obrigatório antes de carregar ou guardar.',
    errMaxBrandsReached: (max) => `Limite máximo de ${max} marcas ativas atingido. Edite uma existente ou remova uma antiga.`,
    errUnreadableDuration: 'Não foi possível ler a duração do vídeo.',
    errUnsupportedVideo: 'Formato de vídeo não suportado. Use MP4 ou WebM.',
    errLoadVideos: 'Falha ao carregar vídeos de anúncio.',
    errLoadBanners: 'Falha ao carregar banners de anúncio.',
    errLoadMedia: 'Falha ao carregar mídia de anúncio.',
    errStoreNotBound: 'A loja não está ligada neste dispositivo.',
    errVideoMaxSize: (slot) => `Vídeo Linha ${slot}: Tamanho máximo de 100 MB.`,
    errVideoMaxDuration: (slot, secs) => `Duração máxima do vídeo é 3 minutos (180s)! (Linha ${slot}: ${secs}s)`,
    errVideoSync: 'Falha ao sincronizar vídeo com o servidor.',
    errVideoUpload: 'Falha ao carregar vídeo.',
    okVideoUploaded: (slot, brand, durLabel) => `Vídeo Linha ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) carregado e ativo de imediato!`,
    okVideoDeleted: (slot) => `Vídeo Linha ${slot} eliminado.`,
    errVideoDelete: 'Falha ao eliminar vídeo.',
    errBannerMaxSize: (slot) => `Banner Linha ${slot}: Tamanho máximo de 15 MB.`,
    errBannerSync: 'Falha ao sincronizar banner com o servidor.',
    errBannerUpload: 'Falha ao carregar banner.',
    okBannerUploaded: (slot, brand, durLabel) => `Banner Linha ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) carregado e ativo!`,
    okBannerDeleted: (slot) => `Banner Linha ${slot} eliminado.`,
    errBannerDelete: 'Falha ao eliminar banner.',
    okBrandSaved: (brand, durLabel, activeCount, max) => `Definições de anúncio "${brand}" (${durLabel}) guardadas! (${activeCount}/${max} marcas ativas)`,
    errBrandSave: 'Falha ao guardar definições da marca.',
    okBrandDeleted: (brand) => `Campanha da marca "${brand}" eliminada.`,
    errBrandDelete: 'Falha ao eliminar campanha da marca.',
    videoSlotEmpty: (slot) => `Linha Vídeo ${slot} Vazia`,
    videoSlotTitle: (slot) => `Vídeo Anúncio Linha ${slot}`,
    videoActiveMeta: (secs, size) => `Ativo · ${secs}s · ${size}`,
    packageLabel: (durLabel) => `Plano ${durLabel}`,
    validUntil: (dateStr) => ` · Válido até ${dateStr}`,
    videoSlotHint: 'MP4/WebM máx 3 min (180s) · Suporta 9:16, 16:9 ou 1:1.',
    uploading: 'A carregar...',
    renewOrReplace: 'Substituir Vídeo',
    uploadVideo: 'Carregar Vídeo',
    deleteBtn: 'Eliminar',
    bannerSectionTitle: '10 Linhas Carregar Banner de Anúncio',
    bannerSectionHint: 'Exibido em rotação automática em todas as páginas',
    bannerAlt: (slot) => `Banner Linha ${slot}`,
    bannerSlotEmpty: (slot) => `Linha Banner ${slot} Vazia`,
    bannerSlotTitle: (slot) => `Banner Imagem Linha ${slot}`,
    bannerActiveMeta: (size) => `Ativo em Todo o Lado · ${size}`,
    bannerSlotHint: 'JPG, PNG ou WebP (recomendado 16:6 / 16:9).',
    uploadBanner: 'Carregar Banner',
    countVideo: 'Vídeos',
    countBanner: 'Banners',
    brandLabel: 'Nome da Marca',
    brandPlaceholder: 'Exemplo: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Duração da Subscrição (Meses)',
    durationNoticePre: 'Os anúncios desta marca ficarão ativos por ',
    durationNoticePost: '. Pode guardar até 10 marcas ativas distintas ao mesmo tempo.',
    loadingSlots: 'A carregar espaços de anúncio...',
    videoSectionTitle: '10 Linhas Carregar Vídeo de Anúncio',
    videoSectionHint: 'Pré-visualização imediata após carregar linhas 1–10',
    videoInfoPre: 'Os vídeos passam em ',
    videoInfoStrong1: 'ecrã inteiro com som',
    videoInfoMid1: ' ao abrir o Catálogo e Resumo do Pedido (botão ',
    videoInfoSkip1: 'Saltar Anúncio',
    videoInfoMid2: ' após 5s sem fechar automaticamente; ou ao clicar ',
    videoInfoOrderBtn: 'Submeter Pedido',
    videoInfoSkip2: 'Saltar Anúncio',
    videoInfoMid3: ' após 10s). Suporta ',
    videoInfoRatio1: '9:16',
    videoInfoMid4: ', ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' e ',
    videoInfoRatio3: '1:1',
    videoInfoPost: '.',
    sec15Title: 'Linhas 1–5 · Vídeos Principais',
    sec610Title: 'Linhas 6–10 · Vídeos Adicionais',
    multiBrandHeader: (count, max) => `Marcas Ativas (${count}/${max})`,
    multiBrandHint: 'Selecione uma marca abaixo para editar ou adicione nova até 10 marcas.',
    addNewBrandBtn: 'Adicionar Nova Marca',
    newBrandDraftBadge: 'Rascunho Nova Marca',
    deleteBrandBtn: 'Eliminar Esta Marca',
    confirmDeleteBrandBtn: 'Confirmar Eliminação',
    cancelBtn: 'Cancelar',
    saveBrandBtn: 'Guardar Definições Anúncio',
    savingBrandBtn: 'A guardar...',
    saveFooterHint: 'Guarda nome, duração e vídeos/banners desta marca sem apagar outras.',
    stepBadge1: '1. Nome da Marca',
    stepBadge2: '2. Duração da Subscrição',
    stepBadge3: '3. 10 Linhas Vídeo',
    stepBadge4: '4. 10 Linhas Banner',
    stepBadge5: '5. Guardar Definições',
  },
  ms: {
    errBrandRequired: 'Nama jenama wajib diisi dahulu sebelum muat naik atau simpan.',
    errMaxBrandsReached: (max) => `Had maksimum ${max} jenama iklan aktif tercapai. Pilih jenama sedia ada atau padam jenama lama dahulu.`,
    errUnreadableDuration: 'Tempoh video tidak dapat dibaca.',
    errUnsupportedVideo: 'Format video tidak disokong pelayar. Gunakan MP4 atau WebM.',
    errLoadVideos: 'Gagal memuat video iklan.',
    errLoadBanners: 'Gagal memuat sepanduk iklan.',
    errLoadMedia: 'Gagal memuat media iklan.',
    errStoreNotBound: 'Kedai belum dihubungkan pada peranti ini.',
    errVideoMaxSize: (slot) => `Video Baris ${slot}: Saiz fail maksimum 100 MB.`,
    errVideoMaxDuration: (slot, secs) => `Tempoh maksimum video ialah 3 minit (180 saat)! (Baris ${slot}: ${secs}s)`,
    errVideoSync: 'Gagal menyegerakkan video ke pelayan.',
    errVideoUpload: 'Gagal memuat naik video.',
    okVideoUploaded: (slot, brand, durLabel) => `Video Baris ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) berjaya dimuat naik dan terus aktif!`,
    okVideoDeleted: (slot) => `Video Baris ${slot} dipadam.`,
    errVideoDelete: 'Gagal memadam video.',
    errBannerMaxSize: (slot) => `Sepanduk Baris ${slot}: Saiz gambar maksimum 15 MB.`,
    errBannerSync: 'Gagal menyegerakkan sepanduk ke pelayan.',
    errBannerUpload: 'Gagal memuat naik sepanduk.',
    okBannerUploaded: (slot, brand, durLabel) => `Sepanduk Baris ${slot}${brand ? ` (${brand})` : ''} (${durLabel}) berjaya dimuat naik!`,
    okBannerDeleted: (slot) => `Sepanduk Baris ${slot} dipadam.`,
    errBannerDelete: 'Gagal memadam sepanduk.',
    okBrandSaved: (brand, durLabel, activeCount, max) => `Tetapan iklan "${brand}" (${durLabel}) berjaya disimpan! (${activeCount}/${max} jenama aktif)`,
    errBrandSave: 'Gagal menyimpan tetapan iklan jenama.',
    okBrandDeleted: (brand) => `Kempen iklan "${brand}" dipadam.`,
    errBrandDelete: 'Gagal memadam kempen jenama.',
    videoSlotEmpty: (slot) => `Baris Video ${slot} Kosong`,
    videoSlotTitle: (slot) => `Video Iklan Baris ${slot}`,
    videoActiveMeta: (secs, size) => `Aktif · ${secs} saat · ${size}`,
    packageLabel: (durLabel) => `Pakej ${durLabel}`,
    validUntil: (dateStr) => ` · Sah sehingga ${dateStr}`,
    videoSlotHint: 'MP4/WebM maks 3 minit (180 saat) · Sokong 9:16, 16:9 atau 1:1.',
    uploading: 'Memuat naik...',
    renewOrReplace: 'Ganti Video',
    uploadVideo: 'Muat Naik Video',
    deleteBtn: 'Padam',
    bannerSectionTitle: '10 Baris Muat Naik Iklan Sepanduk',
    bannerSectionHint: 'Dipaparkan bergilir secara automatik di semua halaman pengguna',
    bannerAlt: (slot) => `Sepanduk Baris ${slot}`,
    bannerSlotEmpty: (slot) => `Baris Sepanduk ${slot} Kosong`,
    bannerSlotTitle: (slot) => `Sepanduk Gambar Baris ${slot}`,
    bannerActiveMeta: (size) => `Aktif di Semua Halaman · ${size}`,
    bannerSlotHint: 'Format JPG, PNG atau WebP (disyorkan nisbah 16:6 / 16:9).',
    uploadBanner: 'Muat Naik Sepanduk',
    countVideo: 'Video',
    countBanner: 'Sepanduk',
    brandLabel: 'Nama Jenama',
    brandPlaceholder: 'Contoh: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Tempoh Langganan (Berapa Bulan)',
    durationNoticePre: 'Iklan jenama ini akan aktif selama ',
    durationNoticePost: '. Anda boleh menyimpan sehingga 10 jenama berbeza serentak tanpa menimpa jenama sedia ada.',
    loadingSlots: 'Memuat slot iklan berbayar...',
    videoSectionTitle: '10 Baris Muat Naik Iklan Video',
    videoSectionHint: 'Pratonton muncul serta-merta selepas muat naik baris 1–10',
    videoInfoPre: 'Video dimainkan ',
    videoInfoStrong1: 'skrin penuh bersuara',
    videoInfoMid1: ' semasa pengguna masuk katalog & buka Butiran Pesanan (butang ',
    videoInfoSkip1: 'Langkau Iklan',
    videoInfoMid2: ' aktif selepas 5 saat tanpa tutup paksa; atau semasa ',
    videoInfoOrderBtn: 'Hantar Pesanan',
    videoInfoSkip2: 'Langkau Iklan',
    videoInfoMid3: ' 10 saat). Menyokong ',
    videoInfoRatio1: '9:16',
    videoInfoMid4: ', ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' & ',
    videoInfoRatio3: '1:1',
    videoInfoPost: '.',
    sec15Title: 'Baris 1–5 · Video Utama',
    sec610Title: 'Baris 6–10 · Video Tambahan',
    multiBrandHeader: (count, max) => `Jenama Iklan Aktif (${count}/${max})`,
    multiBrandHint: 'Pilih jenama di bawah untuk kemas kini atau tambah jenama baharu hingga 10 jenama.',
    addNewBrandBtn: 'Tambah Jenama Baharu',
    newBrandDraftBadge: 'Draf Jenama Baharu',
    deleteBrandBtn: 'Padam Jenama Ini',
    confirmDeleteBrandBtn: 'Sahkan Padam Jenama',
    cancelBtn: 'Batal',
    saveBrandBtn: 'Simpan Tetapan Iklan',
    savingBrandBtn: 'Menyimpan...',
    saveFooterHint: 'Menyimpan nama jenama, tempoh langganan & semua video/sepanduk jenama ini tanpa menimpa jenama lain.',
    stepBadge1: '1. Nama Jenama',
    stepBadge2: '2. Tempoh Langganan',
    stepBadge3: '3. 10 Baris Video',
    stepBadge4: '4. 10 Baris Sepanduk',
    stepBadge5: '5. Simpan Tetapan Iklan',
  },
};

function isLocalOnlyAdSession(storeId?: number, authToken?: string): boolean {
  if (storeId === 999901) return true;
  const clean = (authToken || '').trim();
  return (
    !clean ||
    clean === 'offline-staff' ||
    clean === 'offline-owner' ||
    clean === 'offline-trial' ||
    clean === 'offline-dev' ||
    clean === 'trial-token' ||
    clean.startsWith('firestore-')
  );
}

function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca file media'));
    reader.readAsDataURL(file);
  });
}

function readVideoDurationSeconds(
  file: File,
  errMessages: { unreadable: string; unsupported: string }
): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    let timeoutId = 0;

    const cleanup = () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = 0;
      }
      video.onloadedmetadata = null;
      video.ondurationchange = null;
      video.ontimeupdate = null;
      video.onloadeddata = null;
      video.onerror = null;
      try {
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore cleanup error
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

    const trySettleFiniteDuration = () => {
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finishResolve(dur);
        return true;
      }
      return false;
    };

    timeoutId = window.setTimeout(() => {
      if (trySettleFiniteDuration()) return;
      // Some Android WebM/captured videos decode frames cleanly without reporting header duration
      if (video.readyState >= 1 && video.duration === Infinity) {
        finishResolve(1);
        return;
      }
      finishReject(errMessages.unreadable);
    }, 8000);

    video.onloadedmetadata = () => {
      if (trySettleFiniteDuration()) return;
      if (video.duration === Infinity) {
        // Trigger Chrome/WebKit duration calculation for unindexed WebM files
        try {
          video.currentTime = 1e7;
        } catch {
          // Wait for loadeddata/timeout fallback
        }
      }
    };

    video.ondurationchange = () => {
      trySettleFiniteDuration();
    };

    video.ontimeupdate = () => {
      if (trySettleFiniteDuration()) return;
    };

    video.onloadeddata = () => {
      trySettleFiniteDuration();
    };

    video.onerror = () => {
      finishReject(errMessages.unsupported);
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

function makeCompositeKey(brandKey: string, slot: number): string {
  return `${normalizeAdBrandKey(brandKey)}::${slot}`;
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
  const { language, tr, getAdDurationLabel, formatDateLocalized } = useI18n();
  const copy = ADS_COPY[language];

  const [videos, setVideos] = useState<AdVideoRecord[]>([]);
  const [banners, setBanners] = useState<AdBannerRecord[]>([]);
  const [savedCampaigns, setSavedCampaigns] = useState<AdBrandCampaignSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // Selected existing brandKey OR '' when composing a brand new draft
  const [selectedBrandKey, setSelectedBrandKey] = useState<string>('');
  const [isNewBrandDraft, setIsNewBrandDraft] = useState<boolean>(false);
  const [brandNameInput, setBrandNameInput] = useState('');
  const [selectedPackageMonths, setSelectedPackageMonths] = useState<number>(3);

  // Per-slot concurrent busy flags keyed by `${brandKey}::${slot}`
  const [uploadingVideos, setUploadingVideos] = useState<Record<string, boolean>>({});
  const [deletingVideos, setDeletingVideos] = useState<Record<string, boolean>>({});
  const [uploadingBanners, setUploadingBanners] = useState<Record<string, boolean>>({});
  const [deletingBanners, setDeletingBanners] = useState<Record<string, boolean>>({});
  const [savingBrandSettings, setSavingBrandSettings] = useState(false);
  const [confirmDeleteBrand, setConfirmDeleteBrand] = useState(false);
  const [deletingBrand, setDeletingBrand] = useState(false);
  const [slotErrors, setSlotErrors] = useState<Record<string, string>>({});
  const [failedPreviewKeys, setFailedPreviewKeys] = useState<Record<string, boolean>>({});

  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const brandInputRef = useRef<HTMLInputElement | null>(null);
  const onUnauthorizedRef = useRef(onUnauthorized);
  const onAdsChangedRef = useRef(onAdsChanged);
  const trRef = useRef(tr);
  onUnauthorizedRef.current = onUnauthorized;
  onAdsChangedRef.current = onAdsChanged;
  trRef.current = tr;

  const remoteVideoKeysRef = useRef<Set<string>>(new Set());
  const remoteBannerKeysRef = useRef<Set<string>>(new Set());
  // Guard freshly uploaded previews for 6s so slower remote snapshots cannot clobber instant preview
  const recentUploadsRef = useRef<Map<string, number>>(new Map());
  const hasInitializedBrandRef = useRef(false);

  const brandSummaries = useMemo(
    () => summarizeAdBrandCampaigns(videos, banners, savedCampaigns),
    [videos, banners, savedCampaigns]
  );

  // Active working brandKey
  const activeBrandKey = useMemo(() => {
    if (!isNewBrandDraft && selectedBrandKey) return selectedBrandKey;
    const trimmed = brandNameInput.trim();
    if (trimmed) return normalizeAdBrandKey(undefined, trimmed);
    return 'default';
  }, [isNewBrandDraft, selectedBrandKey, brandNameInput]);

  // Select first saved brand once initial load finishes if user hasn't started typing
  useEffect(() => {
    if (hasInitializedBrandRef.current || isNewBrandDraft) return;
    if (brandSummaries.length > 0 && !selectedBrandKey) {
      const first = brandSummaries[0];
      hasInitializedBrandRef.current = true;
      setSelectedBrandKey(first.brandKey);
      setBrandNameInput(first.brandName || '');
      setSelectedPackageMonths(first.packageMonths || 3);
    }
  }, [brandSummaries, isNewBrandDraft, selectedBrandKey]);

  const applyFirestoreSnapshot = useCallback(
    (payload: { videos: AdVideoRecord[]; banners: AdBannerRecord[] }) => {
      const now = Date.now();
      const nextRemoteVideoKeys = new Set(
        payload.videos.map((v) => makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber))
      );
      const prevRemoteVideoKeys = remoteVideoKeysRef.current;
      remoteVideoKeysRef.current = nextRemoteVideoKeys;

      setVideos((prev) => {
        const videoMap = new Map<string, AdVideoRecord>();
        for (const item of prev) {
          const k = makeCompositeKey(resolveRecordBrandKey(item), item.slotNumber);
          const recentTs = recentUploadsRef.current.get(`v:${k}`) || 0;
          if (prevRemoteVideoKeys.has(k) && !nextRemoteVideoKeys.has(k) && now - recentTs > 6000) {
            continue;
          }
          videoMap.set(k, item);
        }
        for (const remote of payload.videos) {
          const k = makeCompositeKey(resolveRecordBrandKey(remote), remote.slotNumber);
          const recentTs = recentUploadsRef.current.get(`v:${k}`) || 0;
          const existing = videoMap.get(k);
          // Preserve fresher local optimistic item if remote hasn't caught up yet
          if (existing && now - recentTs <= 6000 && existing.updatedAt >= remote.updatedAt) {
            continue;
          }
          videoMap.set(k, remote);
        }
        return Array.from(videoMap.values()).sort(
          (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
        );
      });

      const nextRemoteBannerKeys = new Set(
        payload.banners.map((b) => makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber))
      );
      const prevRemoteBannerKeys = remoteBannerKeysRef.current;
      remoteBannerKeysRef.current = nextRemoteBannerKeys;

      setBanners((prev) => {
        const bannerMap = new Map<string, AdBannerRecord>();
        for (const item of prev) {
          const k = makeCompositeKey(resolveRecordBrandKey(item), item.slotNumber);
          const recentTs = recentUploadsRef.current.get(`b:${k}`) || 0;
          if (prevRemoteBannerKeys.has(k) && !nextRemoteBannerKeys.has(k) && now - recentTs > 6000) {
            continue;
          }
          bannerMap.set(k, item);
        }
        for (const remote of payload.banners) {
          const k = makeCompositeKey(resolveRecordBrandKey(remote), remote.slotNumber);
          const recentTs = recentUploadsRef.current.get(`b:${k}`) || 0;
          const existing = bannerMap.get(k);
          if (existing && now - recentTs <= 6000 && existing.updatedAt >= remote.updatedAt) {
            continue;
          }
          bannerMap.set(k, remote);
        }
        return Array.from(bannerMap.values()).sort(
          (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
        );
      });
    },
    []
  );

  const loadAllAds = useCallback(async () => {
    setLoading(true);
    try {
      if (storageMode === 'device') {
        if (!storeId) {
          setVideos([]);
          setBanners([]);
          setSavedCampaigns([]);
          return;
        }
        const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
        const canUseServer = !isLocalOnlyAdSession(storeId, authToken) && isOnlineNow;

        let serverVideos: AdVideoRecord[] = [];
        let serverBanners: AdBannerRecord[] = [];
        let serverBrands: AdBrandCampaignSummary[] = [];
        if (canUseServer) {
          try {
            const [vRes, bRes] = await Promise.all([
              fetch('/api/staff/ads/videos', {
                cache: 'no-store',
                headers: { Authorization: `Bearer ${authToken}` },
              }),
              fetch('/api/staff/ads/banners', {
                cache: 'no-store',
                headers: { Authorization: `Bearer ${authToken}` },
              }),
            ]);
            if (vRes.ok && bRes.ok) {
              const [vParsed, bParsed] = await Promise.all([
                safeParseJsonResponse<{ videos?: AdVideoRecord[]; brands?: AdBrandCampaignSummary[] }>(vRes),
                safeParseJsonResponse<{ banners?: AdBannerRecord[] }>(bRes),
              ]);
              if (vParsed.isJson && vParsed.data) {
                serverVideos = vParsed.data.videos || [];
                serverBrands = vParsed.data.brands || [];
              }
              if (bParsed.isJson && bParsed.data) {
                serverBanners = bParsed.data.banners || [];
              }
            }
          } catch {
            // Fallback to local device storage + Firestore
          }
        }

        const [localVideos, localBanners, localBrands, fsStoreAds] = await Promise.all([
          listDeviceAdVideos(storeId),
          listDeviceAdBanners(storeId),
          listDeviceAdBrandCampaigns(storeId),
          isOnlineNow && isFirebaseConfigured && storeId !== 999901
            ? fetchStoreAdsFromFirestore(storeId).catch(() => ({
                videos: [] as AdVideoRecord[],
                banners: [] as AdBannerRecord[],
              }))
            : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
        ]);

        for (const v of fsStoreAds.videos) {
          remoteVideoKeysRef.current.add(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber));
        }
        for (const b of fsStoreAds.banners) {
          remoteBannerKeysRef.current.add(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber));
        }

        const mergedBrandsMap = new Map<string, AdBrandCampaignSummary>();
        for (const c of localBrands) mergedBrandsMap.set(c.brandKey, c);
        for (const c of serverBrands) mergedBrandsMap.set(c.brandKey, c);
        setSavedCampaigns(Array.from(mergedBrandsMap.values()));

        const nowTs = Date.now();
        setVideos((prev) => {
          const videoMap = new Map<string, AdVideoRecord>();
          for (const v of fsStoreAds.videos) {
            videoMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
          }
          for (const v of serverVideos) {
            videoMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
          }
          for (const v of localVideos) {
            videoMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
          }
          for (const v of prev) {
            const k = makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber);
            const recentTs = recentUploadsRef.current.get(`v:${k}`) || 0;
            if (remoteVideoKeysRef.current.has(k) || nowTs - recentTs <= 6000) {
              videoMap.set(k, v);
            }
          }
          return Array.from(videoMap.values()).sort(
            (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
          );
        });
        setBanners((prev) => {
          const bannerMap = new Map<string, AdBannerRecord>();
          for (const b of fsStoreAds.banners) {
            bannerMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
          }
          for (const b of serverBanners) {
            bannerMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
          }
          for (const b of localBanners) {
            bannerMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
          }
          for (const b of prev) {
            const k = makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber);
            const recentTs = recentUploadsRef.current.get(`b:${k}`) || 0;
            if (remoteBannerKeysRef.current.has(k) || nowTs - recentTs <= 6000) {
              bannerMap.set(k, b);
            }
          }
          return Array.from(bannerMap.values()).sort(
            (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
          );
        });
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        const [snap, fsDev] = await Promise.all([
          loadDeveloperDeviceSnapshot(),
          isFirebaseConfigured
            ? fetchDeveloperAdsFromFirestore().catch(() => ({
                videos: [] as AdVideoRecord[],
                banners: [] as AdBannerRecord[],
              }))
            : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
        ]);
        const vMap = new Map<string, AdVideoRecord>();
        for (const v of fsDev.videos) vMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
        for (const v of snap.videos) vMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
        const bMap = new Map<string, AdBannerRecord>();
        for (const b of fsDev.banners) bMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
        for (const b of snap.banners) bMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
        setVideos(Array.from(vMap.values()));
        setBanners(Array.from(bMap.values()));
        setSavedCampaigns(snap.brands);
      } else {
        try {
          const [vRes, bRes] = await Promise.all([
            videoListEndpoint
              ? fetch(videoListEndpoint, {
                  cache: 'no-store',
                  headers: { Authorization: `Bearer ${authToken}` },
                })
              : Promise.resolve(null),
            bannerListEndpoint
              ? fetch(bannerListEndpoint, {
                  cache: 'no-store',
                  headers: { Authorization: `Bearer ${authToken}` },
                })
              : Promise.resolve(null),
          ]);

          if (vRes?.status === 401 || vRes?.status === 403 || bRes?.status === 401 || bRes?.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }

          let nextVideos: AdVideoRecord[] = [];
          let nextBanners: AdBannerRecord[] = [];
          let nextBrands: AdBrandCampaignSummary[] = [];
          if (vRes) {
            const vParsed = await safeParseJsonResponse<{
              videos?: AdVideoRecord[];
              brands?: AdBrandCampaignSummary[];
              error?: string;
            }>(vRes);
            if (!vRes.ok || !vParsed.isJson || !vParsed.data) {
              throw new Error(vParsed.data?.error ? trRef.current(vParsed.data.error) : copy.errLoadVideos);
            }
            nextVideos = vParsed.data.videos || [];
            nextBrands = vParsed.data.brands || [];
          }
          if (bRes) {
            const bParsed = await safeParseJsonResponse<{
              banners?: AdBannerRecord[];
              error?: string;
            }>(bRes);
            if (!bRes.ok || !bParsed.isJson || !bParsed.data) {
              throw new Error(bParsed.data?.error ? trRef.current(bParsed.data.error) : copy.errLoadBanners);
            }
            nextBanners = bParsed.data.banners || [];
          }

          setSavedCampaigns(nextBrands);
          setVideos((prev) => {
            const videoMap = new Map<string, AdVideoRecord>();
            for (const v of prev) {
              const k = makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber);
              if (remoteVideoKeysRef.current.has(k)) videoMap.set(k, v);
            }
            for (const v of nextVideos) {
              videoMap.set(makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber), v);
            }
            return Array.from(videoMap.values()).sort(
              (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
            );
          });
          setBanners((prev) => {
            const bannerMap = new Map<string, AdBannerRecord>();
            for (const b of prev) {
              const k = makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber);
              if (remoteBannerKeysRef.current.has(k)) bannerMap.set(k, b);
            }
            for (const b of nextBanners) {
              bannerMap.set(makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber), b);
            }
            return Array.from(bannerMap.values()).sort(
              (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
            );
          });
        } catch (netErr: any) {
          if (developerLocalFallback) {
            const [snap, fsDev] = await Promise.all([
              loadDeveloperDeviceSnapshot(),
              isFirebaseConfigured
                ? fetchDeveloperAdsFromFirestore().catch(() => ({
                    videos: [] as AdVideoRecord[],
                    banners: [] as AdBannerRecord[],
                  }))
                : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
            ]);
            setVideos((prev) => (prev.length > 0 ? prev : fsDev.videos.length > 0 ? fsDev.videos : snap.videos));
            setBanners((prev) => (prev.length > 0 ? prev : fsDev.banners.length > 0 ? fsDev.banners : snap.banners));
            setSavedCampaigns((prev) => (prev.length > 0 ? prev : snap.brands));
          } else {
            throw netErr;
          }
        }
      }
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? trRef.current(err.message) : copy.errLoadMedia });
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
    copy.errLoadVideos,
    copy.errLoadBanners,
    copy.errLoadMedia,
  ]);

  useEffect(() => {
    void loadAllAds();
  }, [loadAllAds]);

  // Real-time Firebase Firestore onSnapshot listener
  useEffect(() => {
    remoteVideoKeysRef.current = new Set();
    remoteBannerKeysRef.current = new Set();

    if (!isFirebaseConfigured) return;

    if (storageMode === 'device') {
      if (!storeId || storeId === 999901) return;
      const unsubscribe = subscribeStoreAdsInFirestore(storeId, (payload) => {
        applyFirestoreSnapshot(payload);
      });
      return () => unsubscribe();
    }

    const unsubscribe = subscribeDeveloperAdsInFirestore((payload) => {
      applyFirestoreSnapshot(payload);
    });
    return () => unsubscribe();
  }, [storageMode, storeId, applyFirestoreSnapshot]);

  // Helpers to enforce brand name + max 10 active brands before upload or save
  const resolveTargetBrandForMutation = (
    allowAutoDraftName = false
  ): { brandName: string; brandKey: string } | null => {
    let cleanBrand = brandNameInput.trim().slice(0, 80);

    if (!cleanBrand) {
      if (!allowAutoDraftName) {
        setMessage({ type: 'err', text: copy.errBrandRequired });
        brandInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        brandInputRef.current?.focus();
        return null;
      }

      if (!isNewBrandDraft && selectedBrandKey) {
        const selectedBrand = brandSummaries.find((b) => b.brandKey === selectedBrandKey);
        cleanBrand = (selectedBrand?.brandName || selectedBrandKey).trim().slice(0, 80);
      } else {
        if (brandSummaries.length >= MAX_AD_BRANDS) {
          setMessage({ type: 'err', text: copy.errMaxBrandsReached(MAX_AD_BRANDS) });
          return null;
        }
        cleanBrand = makeNextDefaultBrandName(brandSummaries, 'Brand');
      }
      setBrandNameInput(cleanBrand);
    }

    const targetKey =
      !isNewBrandDraft && selectedBrandKey
        ? selectedBrandKey
        : normalizeAdBrandKey(undefined, cleanBrand);

    const alreadyExists = brandSummaries.some((b) => b.brandKey === targetKey);
    if (!alreadyExists && brandSummaries.length >= MAX_AD_BRANDS) {
      setMessage({ type: 'err', text: copy.errMaxBrandsReached(MAX_AD_BRANDS) });
      return null;
    }
    return { brandName: cleanBrand, brandKey: targetKey };
  };

  const handleSelectBrand = (brand: AdBrandCampaignSummary) => {
    hasInitializedBrandRef.current = true;
    setIsNewBrandDraft(false);
    setSelectedBrandKey(brand.brandKey);
    setBrandNameInput(brand.brandName || '');
    setSelectedPackageMonths(brand.packageMonths || 3);
    setConfirmDeleteBrand(false);
    setSlotErrors({});
    setMessage(null);
  };

  const handleStartNewBrandDraft = () => {
    if (brandSummaries.length >= MAX_AD_BRANDS) {
      setMessage({ type: 'err', text: copy.errMaxBrandsReached(MAX_AD_BRANDS) });
      return;
    }
    hasInitializedBrandRef.current = true;
    setIsNewBrandDraft(true);
    setSelectedBrandKey('');
    setBrandNameInput('');
    setSelectedPackageMonths(3);
    setConfirmDeleteBrand(false);
    setSlotErrors({});
    setMessage(null);
    setTimeout(() => brandInputRef.current?.focus(), 60);
  };

  // --- VIDEO UPLOAD & DELETE (INSTANT PREVIEW FOR SLOTS 1–10) ---

  const handleUploadVideoSlot = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);

    const targetBrand = resolveTargetBrandForMutation(true);
    if (!targetBrand) return;

    const busyKey = makeCompositeKey(targetBrand.brandKey, slot);
    const slotErrKey = `v:${busyKey}`;
    setSlotErrors((prev) => {
      if (!prev[slotErrKey]) return prev;
      const next = { ...prev };
      delete next[slotErrKey];
      return next;
    });

    if (file.size > 100 * 1024 * 1024) {
      const errText = copy.errVideoMaxSize(slot);
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
      return;
    }

    setUploadingVideos((prev) => ({ ...prev, [busyKey]: true }));

    try {
      const duration = await readVideoDurationSeconds(file, {
        unreadable: copy.errUnreadableDuration,
        unsupported: copy.errUnsupportedVideo,
      });
      if (duration > 180) {
        const errText = copy.errVideoMaxDuration(slot, Math.ceil(duration));
        setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
        setMessage({ type: 'err', text: errText });
        return;
      }

      const cleanBrand = targetBrand.brandName;
      const bKey = targetBrand.brandKey;
      const packageMonths = selectedPackageMonths;
      const expiresAt = computeAdExpiryIsoClient(packageMonths);
      let uploadedVideo: AdVideoRecord | null = null;
      let syncTargetVideo: AdVideoRecord | null = null;
      let serverSyncWarning = '';

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        // Save locally immediately and update UI preview right away (never blocked by server/trial auth)
        uploadedVideo = await saveDeviceAdVideo(
          storeId,
          slot,
          file,
          file.type || 'video/mp4',
          duration,
          {
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
          }
        );
        syncTargetVideo = uploadedVideo;

        recentUploadsRef.current.set(`v:${busyKey}`, Date.now());
        setFailedPreviewKeys((prev) => {
          if (!prev[slotErrKey]) return prev;
          const next = { ...prev };
          delete next[slotErrKey];
          return next;
        });
        setVideos((prev) =>
          [
            ...prev.filter((v) => makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber) !== busyKey),
            uploadedVideo!,
          ].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
        );
        setSelectedBrandKey(bKey);
        setIsNewBrandDraft(false);

        const canSyncServer =
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false);

        if (canSyncServer) {
          try {
            const res = await fetch(`/api/staff/ads/upload/${slot}`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${authToken}`,
                'Content-Type': file.type || 'video/mp4',
                'X-Duration-Seconds': String(duration.toFixed(1)),
                'X-Package-Months': String(packageMonths),
                'X-Brand-Name': encodeURIComponent(cleanBrand),
                'X-Brand-Key': encodeURIComponent(bKey),
              },
              body: file,
            });
            if (res.ok) {
              const upParsed = await safeParseJsonResponse<{ video?: AdVideoRecord }>(res);
              if (upParsed.isJson && upParsed.data?.video) {
                syncTargetVideo = upParsed.data.video;
              }
            } else {
              const errParsed = await safeParseJsonResponse<{ error?: string }>(res);
              serverSyncWarning = errParsed.data?.error ? trRef.current(errParsed.data.error) : copy.errVideoSync;
            }
          } catch {
            serverSyncWarning = copy.errVideoSync;
          }
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        uploadedVideo = await saveDevAdVideoToDevice(
          slot,
          file,
          file.type || 'video/mp4',
          duration,
          {
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
          }
        );
        syncTargetVideo = uploadedVideo;
      } else {
        let serverSucceeded = false;
        try {
          const res = await fetch(`${videoUploadEndpointBase}/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'video/mp4',
              'X-Duration-Seconds': String(duration.toFixed(1)),
              'X-Package-Months': String(packageMonths),
              'X-Brand-Name': encodeURIComponent(cleanBrand),
              'X-Brand-Key': encodeURIComponent(bKey),
            },
            body: file,
          });
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const parsed = await safeParseJsonResponse<{ video?: AdVideoRecord; error?: string }>(res);
          if (res.ok && parsed.isJson && parsed.data?.video) {
            serverSucceeded = true;
            uploadedVideo = parsed.data.video;
            syncTargetVideo = uploadedVideo;
            if (developerLocalFallback) {
              await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration, {
                brandKey: bKey,
                brandName: cleanBrand,
                packageMonths,
                expiresAt: uploadedVideo.expiresAt || expiresAt,
              }).catch(() => {});
            }
          } else if (!developerLocalFallback) {
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errVideoUpload);
          } else {
            serverSyncWarning = parsed.data?.error ? trRef.current(parsed.data.error) : copy.errVideoSync;
          }
        } catch (netErr: any) {
          if (!developerLocalFallback) throw netErr;
          serverSyncWarning = copy.errVideoSync;
        }
        if (!serverSucceeded && developerLocalFallback) {
          uploadedVideo = await saveDevAdVideoToDevice(
            slot,
            file,
            file.type || 'video/mp4',
            duration,
            {
              brandKey: bKey,
              brandName: cleanBrand,
              packageMonths,
              expiresAt,
            }
          );
          syncTargetVideo = uploadedVideo;
        }
      }

      if (uploadedVideo && storageMode !== 'device') {
        recentUploadsRef.current.set(`v:${busyKey}`, Date.now());
        setFailedPreviewKeys((prev) => {
          if (!prev[slotErrKey]) return prev;
          const next = { ...prev };
          delete next[slotErrKey];
          return next;
        });
        setVideos((prev) =>
          [
            ...prev.filter((v) => makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber) !== busyKey),
            uploadedVideo!,
          ].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
        );
      }

      // Bind draft into active brand so remaining slots stay grouped under this brand
      setSelectedBrandKey(bKey);
      setIsNewBrandDraft(false);
      setSavedCampaigns((prev) => {
        const existing = prev.find((c) => c.brandKey === bKey);
        const others = prev.filter((c) => c.brandKey !== bKey);
        return [
          ...others,
          {
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
            videoCount: Math.max(1, existing?.videoCount || 0),
            bannerCount: existing?.bannerCount || 0,
            updatedAt: new Date().toISOString(),
          },
        ];
      });

      setMessage({
        type: 'ok',
        text: serverSyncWarning
          ? `${copy.okVideoUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths))} (${serverSyncWarning})`
          : copy.okVideoUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths)),
      });

      // Run Firestore metadata sync without delaying instant preview render
      if (isFirebaseConfigured && syncTargetVideo) {
        if (storageMode === 'device' && storeId && storeId !== 999901) {
          void upsertStoreAdInFirestore(storeId, 'video', syncTargetVideo).catch(() => {});
        } else if (storageMode === 'server') {
          void upsertDeveloperAdInFirestore('video', syncTargetVideo).catch(() => {});
        }
      }

      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `video-${bKey}-slot-${slot}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      const errText = err?.message ? trRef.current(err.message) : copy.errVideoUpload;
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
    } finally {
      setUploadingVideos((prev) => {
        const next = { ...prev };
        delete next[busyKey];
        return next;
      });
    }
  };

  const handleDeleteVideoSlot = async (slot: number) => {
    const bKey = activeBrandKey;
    const busyKey = makeCompositeKey(bKey, slot);
    const slotErrKey = `v:${busyKey}`;
    setDeletingVideos((prev) => ({ ...prev, [busyKey]: true }));
    setSlotErrors((prev) => {
      if (!prev[slotErrKey]) return prev;
      const next = { ...prev };
      delete next[slotErrKey];
      return next;
    });
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        await deleteDeviceAdVideo(storeId, slot, bKey);
        if (
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await fetch(`/api/staff/ads/videos/${slot}?brandKey=${encodeURIComponent(bKey)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
        if (isFirebaseConfigured && storeId !== 999901) {
          await deleteStoreAdInFirestore(storeId, 'video', slot, bKey);
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        await deleteDevAdVideoFromDevice(slot, bKey);
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('video', slot, bKey);
        }
      } else {
        try {
          const res = await fetch(
            `${videoDeleteEndpointBase}/${slot}?brandKey=${encodeURIComponent(bKey)}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${authToken}` },
            }
          );
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const parsed = await safeParseJsonResponse<{ error?: string }>(res);
          if (!res.ok && !developerLocalFallback) {
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errVideoDelete);
          }
        } catch (err) {
          if (!developerLocalFallback) throw err;
        }
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('video', slot, bKey);
        }
        if (developerLocalFallback) {
          await deleteDevAdVideoFromDevice(slot, bKey).catch(() => {});
        }
      }
      remoteVideoKeysRef.current.delete(busyKey);
      recentUploadsRef.current.delete(`v:${busyKey}`);
      setVideos((prev) =>
        prev.filter((v) => makeCompositeKey(resolveRecordBrandKey(v), v.slotNumber) !== busyKey)
      );
      setMessage({ type: 'ok', text: copy.okVideoDeleted(slot) });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `video-${bKey}-delete-${slot}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      const errText = err?.message ? trRef.current(err.message) : copy.errVideoDelete;
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
    } finally {
      setDeletingVideos((prev) => {
        const next = { ...prev };
        delete next[busyKey];
        return next;
      });
    }
  };

  // --- BANNER IMAGE UPLOAD & DELETE (INSTANT PREVIEW FOR SLOTS 1–10) ---

  const handleUploadBannerSlot = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);

    const targetBrand = resolveTargetBrandForMutation(true);
    if (!targetBrand) return;

    const busyKey = makeCompositeKey(targetBrand.brandKey, slot);
    const slotErrKey = `b:${busyKey}`;
    setSlotErrors((prev) => {
      if (!prev[slotErrKey]) return prev;
      const next = { ...prev };
      delete next[slotErrKey];
      return next;
    });

    if (file.size > 15 * 1024 * 1024) {
      const errText = copy.errBannerMaxSize(slot);
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
      return;
    }

    setUploadingBanners((prev) => ({ ...prev, [busyKey]: true }));

    try {
      const cleanBrand = targetBrand.brandName;
      const bKey = targetBrand.brandKey;
      const packageMonths = selectedPackageMonths;
      const expiresAt = computeAdExpiryIsoClient(packageMonths);
      let uploadedBanner: AdBannerRecord | null = null;
      let syncTargetBanner: AdBannerRecord | null = null;
      let serverSyncWarning = '';

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        uploadedBanner = await saveDeviceAdBanner(storeId, slot, file, file.type || 'image/jpeg', {
          brandKey: bKey,
          brandName: cleanBrand,
          packageMonths,
          expiresAt,
        });
        syncTargetBanner = uploadedBanner;

        // Instant UI update before remote sync
        recentUploadsRef.current.set(`b:${busyKey}`, Date.now());
        setFailedPreviewKeys((prev) => {
          if (!prev[slotErrKey]) return prev;
          const next = { ...prev };
          delete next[slotErrKey];
          return next;
        });
        setBanners((prev) =>
          [
            ...prev.filter((b) => makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber) !== busyKey),
            uploadedBanner!,
          ].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
        );
        setSelectedBrandKey(bKey);
        setIsNewBrandDraft(false);

        const canSyncServer =
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false);

        if (canSyncServer) {
          try {
            const res = await fetch(`/api/staff/ads/banners/upload/${slot}`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${authToken}`,
                'Content-Type': file.type || 'image/jpeg',
                'X-Package-Months': String(packageMonths),
                'X-Brand-Name': encodeURIComponent(cleanBrand),
                'X-Brand-Key': encodeURIComponent(bKey),
              },
              body: file,
            });
            if (res.ok) {
              const upParsed = await safeParseJsonResponse<{ banner?: AdBannerRecord }>(res);
              if (upParsed.isJson && upParsed.data?.banner) {
                syncTargetBanner = upParsed.data.banner;
              }
            } else {
              const errParsed = await safeParseJsonResponse<{ error?: string }>(res);
              serverSyncWarning = errParsed.data?.error ? trRef.current(errParsed.data.error) : copy.errBannerSync;
            }
          } catch {
            serverSyncWarning = copy.errBannerSync;
          }
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        uploadedBanner = await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
          brandKey: bKey,
          brandName: cleanBrand,
          packageMonths,
          expiresAt,
        });
        syncTargetBanner = uploadedBanner;
      } else {
        let serverSucceeded = false;
        try {
          const res = await fetch(`${bannerUploadEndpointBase}/${slot}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
              'Content-Type': file.type || 'image/jpeg',
              'X-Package-Months': String(packageMonths),
              'X-Brand-Name': encodeURIComponent(cleanBrand),
              'X-Brand-Key': encodeURIComponent(bKey),
            },
            body: file,
          });
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const parsed = await safeParseJsonResponse<{ banner?: AdBannerRecord; error?: string }>(res);
          if (res.ok && parsed.isJson && parsed.data?.banner) {
            serverSucceeded = true;
            uploadedBanner = parsed.data.banner;
            syncTargetBanner = uploadedBanner;
            if (developerLocalFallback) {
              await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
                brandKey: bKey,
                brandName: cleanBrand,
                packageMonths,
                expiresAt: uploadedBanner.expiresAt || expiresAt,
              }).catch(() => {});
            }
          } else if (!developerLocalFallback) {
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errBannerUpload);
          } else {
            serverSyncWarning = parsed.data?.error ? trRef.current(parsed.data.error) : copy.errBannerSync;
          }
        } catch (netErr: any) {
          if (!developerLocalFallback) throw netErr;
          serverSyncWarning = copy.errBannerSync;
        }
        if (!serverSucceeded && developerLocalFallback) {
          uploadedBanner = await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
          });
          syncTargetBanner = uploadedBanner;
        }
      }

      if (uploadedBanner && storageMode !== 'device') {
        recentUploadsRef.current.set(`b:${busyKey}`, Date.now());
        setFailedPreviewKeys((prev) => {
          if (!prev[slotErrKey]) return prev;
          const next = { ...prev };
          delete next[slotErrKey];
          return next;
        });
        setBanners((prev) =>
          [
            ...prev.filter((b) => makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber) !== busyKey),
            uploadedBanner!,
          ].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
        );
      }

      setSelectedBrandKey(bKey);
      setIsNewBrandDraft(false);
      setSavedCampaigns((prev) => {
        const existing = prev.find((c) => c.brandKey === bKey);
        const others = prev.filter((c) => c.brandKey !== bKey);
        return [
          ...others,
          {
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
            videoCount: existing?.videoCount || 0,
            bannerCount: Math.max(1, existing?.bannerCount || 0),
            updatedAt: new Date().toISOString(),
          },
        ];
      });

      setMessage({
        type: 'ok',
        text: serverSyncWarning
          ? `${copy.okBannerUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths))} (${serverSyncWarning})`
          : copy.okBannerUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths)),
      });

      if (isFirebaseConfigured && syncTargetBanner) {
        let firestoreBanner = syncTargetBanner;
        if (!firestoreBanner.imageUrl || firestoreBanner.imageUrl.startsWith('blob:')) {
          const dataUrl = await readBlobAsDataUrl(file).catch(() => '');
          if (dataUrl) {
            firestoreBanner = { ...firestoreBanner, imageUrl: dataUrl };
          }
        }
        if (storageMode === 'device' && storeId && storeId !== 999901) {
          void upsertStoreAdInFirestore(storeId, 'banner', firestoreBanner).catch(() => {});
        } else if (storageMode === 'server') {
          void upsertDeveloperAdInFirestore('banner', firestoreBanner).catch(() => {});
        }
      }

      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `banner-${bKey}-slot-${slot}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      const errText = err?.message ? trRef.current(err.message) : copy.errBannerUpload;
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
    } finally {
      setUploadingBanners((prev) => {
        const next = { ...prev };
        delete next[busyKey];
        return next;
      });
    }
  };

  const handleDeleteBannerSlot = async (slot: number) => {
    const bKey = activeBrandKey;
    const busyKey = makeCompositeKey(bKey, slot);
    const slotErrKey = `b:${busyKey}`;
    setDeletingBanners((prev) => ({ ...prev, [busyKey]: true }));
    setSlotErrors((prev) => {
      if (!prev[slotErrKey]) return prev;
      const next = { ...prev };
      delete next[slotErrKey];
      return next;
    });
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        await deleteDeviceAdBanner(storeId, slot, bKey);
        if (
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await fetch(`/api/staff/ads/banners/${slot}?brandKey=${encodeURIComponent(bKey)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
        if (isFirebaseConfigured && storeId !== 999901) {
          await deleteStoreAdInFirestore(storeId, 'banner', slot, bKey);
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        await deleteDevAdBannerFromDevice(slot, bKey);
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('banner', slot, bKey);
        }
      } else {
        try {
          const res = await fetch(
            `${bannerDeleteEndpointBase}/${slot}?brandKey=${encodeURIComponent(bKey)}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${authToken}` },
            }
          );
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const parsed = await safeParseJsonResponse<{ error?: string }>(res);
          if (!res.ok && !developerLocalFallback) {
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errBannerDelete);
          }
        } catch (err) {
          if (!developerLocalFallback) throw err;
        }
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('banner', slot, bKey);
        }
        if (developerLocalFallback) {
          await deleteDevAdBannerFromDevice(slot, bKey).catch(() => {});
        }
      }
      remoteBannerKeysRef.current.delete(busyKey);
      recentUploadsRef.current.delete(`b:${busyKey}`);
      setBanners((prev) =>
        prev.filter((b) => makeCompositeKey(resolveRecordBrandKey(b), b.slotNumber) !== busyKey)
      );
      setMessage({ type: 'ok', text: copy.okBannerDeleted(slot) });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `banner-${bKey}-delete-${slot}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      const errText = err?.message ? trRef.current(err.message) : copy.errBannerDelete;
      setSlotErrors((prev) => ({ ...prev, [slotErrKey]: errText }));
      setMessage({ type: 'err', text: errText });
    } finally {
      setDeletingBanners((prev) => {
        const next = { ...prev };
        delete next[busyKey];
        return next;
      });
    }
  };

  // --- SAVE SETTINGAN IKLAN (MULTI-BRAND UP TO 10 ACTIVE BRANDS) ---

  const handleSaveBrandSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const targetBrand = resolveTargetBrandForMutation(false);
    if (!targetBrand) return;

    const cleanBrand = targetBrand.brandName;
    const bKey = targetBrand.brandKey;
    const packageMonths = selectedPackageMonths;
    const expiresAt = computeAdExpiryIsoClient(packageMonths);
    const now = new Date().toISOString();

    setSavingBrandSettings(true);
    try {
      let updatedVideosForBrand: AdVideoRecord[] | null = null;
      let updatedBannersForBrand: AdBannerRecord[] | null = null;
      let savedCampaign: AdBrandCampaignSummary = {
        brandKey: bKey,
        brandName: cleanBrand,
        packageMonths,
        expiresAt,
        videoCount: 0,
        bannerCount: 0,
        updatedAt: now,
      };

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        const localRes = await saveDeviceAdBrandCampaign(storeId, {
          brandKey: bKey,
          brandName: cleanBrand,
          packageMonths,
          expiresAt,
        });
        savedCampaign = localRes.campaign;
        updatedVideosForBrand = localRes.updatedVideos;
        updatedBannersForBrand = localRes.updatedBanners;

        if (
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          const res = await fetch('/api/staff/ads/brands', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              brandKey: bKey,
              brandName: cleanBrand,
              packageMonths,
              expiresAt,
            }),
          }).catch(() => null);
          if (res && res.ok) {
            const parsed = await safeParseJsonResponse<{
              brand?: AdBrandCampaignSummary;
              videos?: AdVideoRecord[];
              banners?: AdBannerRecord[];
            }>(res);
            if (parsed.isJson && parsed.data) {
              if (parsed.data.brand) savedCampaign = parsed.data.brand;
              if (
                Array.isArray(parsed.data.videos) &&
                parsed.data.videos.length > 0 &&
                updatedVideosForBrand.length === 0
              ) {
                updatedVideosForBrand = parsed.data.videos;
              }
              if (
                Array.isArray(parsed.data.banners) &&
                parsed.data.banners.length > 0 &&
                updatedBannersForBrand.length === 0
              ) {
                updatedBannersForBrand = parsed.data.banners;
              }
            }
          }
        }

        if (isFirebaseConfigured && storeId !== 999901) {
          void upsertStoreAdBrandSettingsInFirestore(
            storeId,
            updatedVideosForBrand,
            updatedBannersForBrand
          ).catch(() => {});
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        const localRes = await saveDevAdBrandCampaignToDevice({
          brandKey: bKey,
          brandName: cleanBrand,
          packageMonths,
          expiresAt,
        });
        savedCampaign = localRes.campaign;
        updatedVideosForBrand = localRes.updatedVideos;
        updatedBannersForBrand = localRes.updatedBanners;
        if (isFirebaseConfigured) {
          void upsertDeveloperAdBrandSettingsInFirestore(
            updatedVideosForBrand,
            updatedBannersForBrand
          ).catch(() => {});
        }
      } else {
        let serverSaved = false;
        try {
          const res = await fetch('/api/dev/ads/brands', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              brandKey: bKey,
              brandName: cleanBrand,
              packageMonths,
              expiresAt,
            }),
          });
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          const parsed = await safeParseJsonResponse<{
            brand?: AdBrandCampaignSummary;
            videos?: AdVideoRecord[];
            banners?: AdBannerRecord[];
            error?: string;
          }>(res);
          if (res.ok && parsed.isJson && parsed.data) {
            serverSaved = true;
            if (parsed.data.brand) savedCampaign = parsed.data.brand;
            if (Array.isArray(parsed.data.videos)) {
              updatedVideosForBrand = parsed.data.videos;
            }
            if (Array.isArray(parsed.data.banners)) {
              updatedBannersForBrand = parsed.data.banners;
            }
            if (developerLocalFallback) {
              await saveDevAdBrandCampaignToDevice({
                brandKey: bKey,
                brandName: cleanBrand,
                packageMonths,
                expiresAt: savedCampaign.expiresAt,
              }).catch(() => {});
            }
          } else if (!developerLocalFallback) {
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errBrandSave);
          }
        } catch (netErr) {
          if (!developerLocalFallback) throw netErr;
        }

        if (!serverSaved && developerLocalFallback) {
          const localRes = await saveDevAdBrandCampaignToDevice({
            brandKey: bKey,
            brandName: cleanBrand,
            packageMonths,
            expiresAt,
          });
          savedCampaign = localRes.campaign;
          updatedVideosForBrand = localRes.updatedVideos;
          updatedBannersForBrand = localRes.updatedBanners;
        }
        if (isFirebaseConfigured && updatedVideosForBrand && updatedBannersForBrand) {
          void upsertDeveloperAdBrandSettingsInFirestore(
            updatedVideosForBrand,
            updatedBannersForBrand
          ).catch(() => {});
        }
      }

      // Merge into React state without touching other saved brands or wiping current brand media
      setVideos((prev) => {
        const nextForBrand =
          updatedVideosForBrand !== null
            ? updatedVideosForBrand
            : prev
                .filter((v) => resolveRecordBrandKey(v) === bKey)
                .map((v) => ({
                  ...v,
                  brandKey: bKey,
                  brandName: cleanBrand,
                  packageMonths,
                  expiresAt: savedCampaign.expiresAt,
                  updatedAt: now,
                }));
        return [...prev.filter((v) => resolveRecordBrandKey(v) !== bKey), ...nextForBrand].sort(
          (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
        );
      });
      setBanners((prev) => {
        const nextForBrand =
          updatedBannersForBrand !== null
            ? updatedBannersForBrand
            : prev
                .filter((b) => resolveRecordBrandKey(b) === bKey)
                .map((b) => ({
                  ...b,
                  brandKey: bKey,
                  brandName: cleanBrand,
                  packageMonths,
                  expiresAt: savedCampaign.expiresAt,
                  updatedAt: now,
                }));
        return [...prev.filter((b) => resolveRecordBrandKey(b) !== bKey), ...nextForBrand].sort(
          (a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber
        );
      });
      setSavedCampaigns((prev) => [...prev.filter((c) => c.brandKey !== bKey), savedCampaign]);
      setSelectedBrandKey(bKey);
      setIsNewBrandDraft(false);

      const nextCount = Math.min(
        MAX_AD_BRANDS,
        new Set([...brandSummaries.map((b) => b.brandKey), bKey]).size
      );

      setMessage({
        type: 'ok',
        text: copy.okBrandSaved(
          cleanBrand,
          getAdDurationLabel(packageMonths),
          nextCount,
          MAX_AD_BRANDS
        ),
      });

      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `brand-save-${bKey}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? trRef.current(err.message) : copy.errBrandSave });
    } finally {
      setSavingBrandSettings(false);
    }
  };

  const handleDeleteBrandCampaign = async () => {
    if (isNewBrandDraft || !selectedBrandKey) return;
    const targetBrand = brandSummaries.find((b) => b.brandKey === selectedBrandKey);
    const labelName = targetBrand?.brandName || brandNameInput.trim() || selectedBrandKey;
    const bKey = selectedBrandKey;

    setDeletingBrand(true);
    setMessage(null);
    try {
      const localVideoSlots = videos
        .filter((v) => resolveRecordBrandKey(v) === bKey)
        .map((v) => v.slotNumber);
      const localBannerSlots = banners
        .filter((b) => resolveRecordBrandKey(b) === bKey)
        .map((b) => b.slotNumber);

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        const delRes = await deleteDeviceAdBrandCampaign(storeId, bKey);
        if (
          !isLocalOnlyAdSession(storeId, authToken) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await fetch(`/api/staff/ads/brands/${encodeURIComponent(bKey)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
        if (isFirebaseConfigured && storeId !== 999901) {
          await deleteStoreAdBrandInFirestore(
            storeId,
            bKey,
            Array.from(new Set([...localVideoSlots, ...delRes.videoSlots])),
            Array.from(new Set([...localBannerSlots, ...delRes.bannerSlots]))
          );
        }
      } else if (developerLocalFallback && isLocalOnlyAdSession(undefined, authToken)) {
        await deleteDevAdBrandCampaignFromDevice(bKey);
        if (isFirebaseConfigured) {
          await deleteDeveloperAdBrandInFirestore(bKey, localVideoSlots, localBannerSlots);
        }
      } else {
        try {
          const res = await fetch(`/api/dev/ads/brands/${encodeURIComponent(bKey)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          });
          if (res.status === 401 || res.status === 403) {
            onUnauthorizedRef.current?.();
            return;
          }
          if (!res.ok && !developerLocalFallback) {
            const parsed = await safeParseJsonResponse<{ error?: string }>(res);
            throw new Error(parsed.data?.error ? trRef.current(parsed.data.error) : copy.errBrandDelete);
          }
        } catch (err) {
          if (!developerLocalFallback) throw err;
        }
        if (isFirebaseConfigured) {
          await deleteDeveloperAdBrandInFirestore(bKey, localVideoSlots, localBannerSlots);
        }
        if (developerLocalFallback) {
          await deleteDevAdBrandCampaignFromDevice(bKey).catch(() => {});
        }
      }

      const remainingBrands = brandSummaries.filter((b) => b.brandKey !== bKey);
      setVideos((prev) => prev.filter((v) => resolveRecordBrandKey(v) !== bKey));
      setBanners((prev) => prev.filter((b) => resolveRecordBrandKey(b) !== bKey));
      setSavedCampaigns((prev) => prev.filter((c) => c.brandKey !== bKey));
      setConfirmDeleteBrand(false);

      if (remainingBrands.length > 0) {
        setSelectedBrandKey(remainingBrands[0].brandKey);
        setBrandNameInput(remainingBrands[0].brandName || '');
        setSelectedPackageMonths(remainingBrands[0].packageMonths || 3);
        setIsNewBrandDraft(false);
      } else {
        setSelectedBrandKey('');
        setBrandNameInput('');
        setSelectedPackageMonths(3);
        setIsNewBrandDraft(true);
      }

      setMessage({ type: 'ok', text: copy.okBrandDeleted(labelName) });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `brand-delete-${bKey}`);
      }
      onAdsChangedRef.current?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? trRef.current(err.message) : copy.errBrandDelete });
    } finally {
      setDeletingBrand(false);
    }
  };

  // Filtered slots for the currently active/draft brand
  const currentBrandVideos = useMemo(() => {
    if (isNewBrandDraft && !selectedBrandKey) {
      // Only show if user already typed & uploaded something into draft brand
      return videos.filter((v) => resolveRecordBrandKey(v) === activeBrandKey);
    }
    return videos.filter((v) => resolveRecordBrandKey(v) === activeBrandKey);
  }, [videos, activeBrandKey, isNewBrandDraft, selectedBrandKey]);

  const currentBrandBanners = useMemo(() => {
    return banners.filter((b) => resolveRecordBrandKey(b) === activeBrandKey);
  }, [banners, activeBrandKey]);

  const videoBySlot = useMemo(
    () => new Map(currentBrandVideos.map((v) => [v.slotNumber, v])),
    [currentBrandVideos]
  );
  const bannerBySlot = useMemo(
    () => new Map(currentBrandBanners.map((b) => [b.slotNumber, b])),
    [currentBrandBanners]
  );

  const renderVideoSlotGroup = (slots: number[], groupTitle: string) => (
    <div className="space-y-3">
      <h4 className="text-xs sm:text-sm font-bold text-[#0369A1] uppercase tracking-wide flex items-center gap-1.5">
        <Film className="w-4 h-4" />
        {groupTitle}
      </h4>
      <div className="space-y-3">
        {slots.map((slot) => {
          const item = videoBySlot.get(slot);
          const busyKey = makeCompositeKey(activeBrandKey, slot);
          const slotErrKey = `v:${busyKey}`;
          const isUploading = Boolean(uploadingVideos[busyKey]);
          const isDeleting = Boolean(deletingVideos[busyKey]);
          const slotError = slotErrors[slotErrKey];
          const previewFailed = Boolean(failedPreviewKeys[slotErrKey]);

          return (
            <div
              key={`${activeBrandKey}-video-row-${slot}`}
              className="bg-white/95 rounded-3xl border border-sky-200 p-4 space-y-3 shadow-[0_10px_28px_rgba(148,163,184,0.14)]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                    #{slot}
                  </div>

                  {isUploading ? (
                    <div className="w-full sm:w-52 md:w-60 aspect-video rounded-xl border-2 border-sky-300 bg-gradient-to-br from-[#E0F2FE] to-[#ECFDF5] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#0369A1] shrink-0 animate-pulse">
                      <Loader2 className="w-6 h-6 animate-spin text-[#0284C7]" />
                      <span>{copy.uploading}</span>
                    </div>
                  ) : item ? (
                    previewFailed ? (
                      <div className="w-full sm:w-52 md:w-60 aspect-video rounded-xl border-2 border-emerald-300 bg-[#ECFDF5] flex flex-col items-center justify-center px-3 text-center text-xs text-emerald-900 shrink-0 gap-1">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                        <span className="font-bold">
                          {copy.videoSlotTitle(slot)} ({Math.round(item.durationSeconds)}s)
                        </span>
                      </div>
                    ) : (
                      <video
                        key={`${activeBrandKey}-${slot}-${item.id}-${item.updatedAt}`}
                        src={item.videoUrl}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        onError={() =>
                          setFailedPreviewKeys((prev) => ({ ...prev, [slotErrKey]: true }))
                        }
                        className="w-full sm:w-52 md:w-60 aspect-video rounded-xl bg-slate-950 object-contain border border-sky-200 shrink-0"
                      />
                    )
                  ) : (
                    <div className="w-full sm:w-52 md:w-60 aspect-video rounded-xl border-2 border-dashed border-sky-200 bg-[#F0F9FF] flex flex-col items-center justify-center text-xs text-[#475569] shrink-0">
                      <Video className="w-5 h-5 mb-1 text-[#0284C7]" />
                      {copy.videoSlotEmpty(slot)}
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-display font-bold text-[#1E293B] text-sm">
                      {copy.videoSlotTitle(slot)}
                      {item?.brandName ? ` · ${item.brandName}` : ''}
                    </p>
                    {item ? (
                      <div className="space-y-0.5 text-xs">
                        <p className="text-emerald-700 font-mono font-semibold tabular-nums">
                          {copy.videoActiveMeta(
                            Math.round(item.durationSeconds),
                            formatBytes(item.fileSizeBytes)
                          )}
                        </p>
                        <p className="text-[#475569] font-medium tabular-nums">
                          {copy.packageLabel(getAdDurationLabel(item.packageMonths || 3))}
                          {item.expiresAt
                            ? copy.validUntil(formatDateLocalized(item.expiresAt))
                            : ''}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[#475569]">{copy.videoSlotHint}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch sm:self-center justify-end">
                  <label className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_6px_16px_rgba(125,211,252,0.3)] btn-pastel-spring">
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {copy.uploading}
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        {item ? copy.renewOrReplace : copy.uploadVideo}
                      </>
                    )}
                    <input
                      type="file"
                      accept="video/*,video/mp4,video/webm,video/quicktime,video/x-m4v"
                      disabled={isUploading}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleUploadVideoSlot(slot, f);
                      }}
                    />
                  </label>

                  {item && (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handleDeleteVideoSlot(slot)}
                      className="min-h-[44px] px-3.5 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap btn-pastel-spring"
                    >
                      <Trash2 className="w-4 h-4" />
                      {copy.deleteBtn}
                    </button>
                  )}
                </div>
              </div>

              {slotError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{slotError}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="space-y-6 animate-pastel-enter">
      {/* Header Summary */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#1E293B]">{title}</h2>
          <p className="text-sm text-[#475569] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs font-mono font-semibold text-[#0369A1] tabular-nums bg-[#E0F2FE] border border-sky-200 px-3.5 py-2 rounded-full">
          <span>
            {brandSummaries.length}/{MAX_AD_BRANDS} Brand
          </span>
          <span>·</span>
          <span>
            {videos.length} {copy.countVideo}
          </span>
          <span>·</span>
          <span>
            {banners.length} {copy.countBanner}
          </span>
        </div>
      </div>

      {/* Multi-Brand Selector Bar (Up to 10 Active Brands Simultaneously) */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-3 shadow-[0_12px_32px_rgba(148,163,184,0.14)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0284C7]" />
              {copy.multiBrandHeader(brandSummaries.length, MAX_AD_BRANDS)}
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">{copy.multiBrandHint}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStartNewBrandDraft}
              disabled={brandSummaries.length >= MAX_AD_BRANDS}
              className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 btn-pastel-spring"
            >
              <Plus className="w-4 h-4" />
              {copy.addNewBrandBtn}
            </button>

            {!isNewBrandDraft && selectedBrandKey && !confirmDeleteBrand && (
              <button
                type="button"
                onClick={() => setConfirmDeleteBrand(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
              >
                <Trash2 className="w-4 h-4" />
                {copy.deleteBrandBtn}
              </button>
            )}

            {confirmDeleteBrand && (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={deletingBrand}
                  onClick={handleDeleteBrandCampaign}
                  className="min-h-[44px] px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {deletingBrand ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  {copy.confirmDeleteBrandBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBrand(false)}
                  className="min-h-[44px] px-3 py-2 rounded-full border border-sky-200 bg-white text-[#475569] text-xs font-semibold cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
              </div>
            )}
          </div>
        </div>

        {(brandSummaries.length > 0 || isNewBrandDraft) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {brandSummaries.map((b) => {
              const isSelected = !isNewBrandDraft && selectedBrandKey === b.brandKey;
              return (
                <button
                  key={b.brandKey}
                  type="button"
                  onClick={() => handleSelectBrand(b)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer btn-pastel-spring ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-400 text-[#1E293B] shadow-sm'
                      : 'bg-[#F8FAFC] border-sky-200 text-[#334155] hover:bg-[#F0F9FF]'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold leading-tight">
                    {b.brandName || b.brandKey}
                  </div>
                  <div className="text-[11px] font-mono text-[#475569] mt-0.5 tabular-nums">
                    {getAdDurationLabel(b.packageMonths)} · {b.videoCount}V · {b.bannerCount}B
                  </div>
                </button>
              );
            })}
            {isNewBrandDraft && (
              <div className="min-h-[44px] px-3.5 py-2 rounded-2xl border-2 border-dashed border-sky-400 bg-[#F0F9FF] text-[#0369A1] flex items-center text-xs font-bold">
                + {brandNameInput.trim() || copy.newBrandDraftBadge}
              </div>
            )}
          </div>
        )}
      </div>

      {message && (
        <div
          role={message.type === 'err' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl border text-sm font-medium flex items-start gap-2.5 ${
            message.type === 'ok'
              ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {message.type === 'ok' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* STRICT TOP-TO-BOTTOM FORM:
          1. Nama Brand
          2. Durasi Berlangganan
          3. 10 Baris Upload Iklan Video
          4. 10 Baris Upload Iklan Banner
          5. Tombol Save Settingan Iklan */}
      <form onSubmit={handleSaveBrandSettings} className="space-y-6">
        {/* 1. NAMA BRAND */}
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-3 shadow-[0_12px_32px_rgba(148,163,184,0.14)]">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
            {copy.stepBadge1}
          </span>
          <div>
            <label
              htmlFor="ad-brand-name"
              className="block text-sm font-bold text-[#1E293B] mb-2"
            >
              {copy.brandLabel}
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={brandInputRef}
                id="ad-brand-name"
                type="text"
                maxLength={80}
                value={brandNameInput}
                onChange={(e) => {
                  setBrandNameInput(e.target.value);
                  if (message?.type === 'err') setMessage(null);
                }}
                placeholder={copy.brandPlaceholder}
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full border-2 border-sky-200 text-sm text-[#1E293B] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#38BDF8]"
                required
              />
            </div>
          </div>
        </div>

        {/* 2. DURASI BERLANGGANAN (BERAPA BULAN) */}
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_12px_32px_rgba(148,163,184,0.14)]">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
            <Calendar className="w-3.5 h-3.5" />
            {copy.stepBadge2}
          </span>
          <div>
            <span className="block text-sm font-bold text-[#1E293B] mb-2.5">
              {copy.durationLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BRAND_AD_DURATION_OPTIONS.map((opt) => {
                const active = selectedPackageMonths === opt.months;
                return (
                  <button
                    key={opt.months}
                    type="button"
                    onClick={() => setSelectedPackageMonths(opt.months)}
                    className={`min-h-[48px] px-3 sm:px-4 py-2.5 rounded-full border text-xs sm:text-sm font-bold transition-all cursor-pointer text-center leading-tight btn-pastel-spring ${
                      active
                        ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-400 text-[#1E293B] shadow-sm'
                        : 'bg-[#F0F9FF] border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                    }`}
                  >
                    {getAdDurationLabel(opt.months)}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-4 py-3">
            {copy.durationNoticePre}
            <strong className="tabular-nums">{getAdDurationLabel(selectedPackageMonths)}</strong>
            {copy.durationNoticePost}
          </p>
        </div>

        {/* 3. 10 BARIS UPLOAD IKLAN VIDEO */}
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-5 shadow-[0_12px_32px_rgba(148,163,184,0.14)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-sky-100">
            <div className="space-y-1">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
                {copy.stepBadge3}
              </span>
              <h3 className="font-display text-base font-extrabold text-[#1E293B] flex items-center gap-2 pt-1">
                <Film className="w-4 h-4 text-[#0284C7]" />
                {copy.videoSectionTitle} ({currentBrandVideos.length}/10)
              </h3>
            </div>
            <span className="text-xs text-[#475569]">{copy.videoSectionHint}</span>
          </div>

          <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 px-4 py-3 text-xs sm:text-sm text-[#1E293B]">
            {copy.videoInfoPre}
            <strong>{copy.videoInfoStrong1}</strong>
            {copy.videoInfoMid1}
            <strong>{copy.videoInfoSkip1}</strong>
            {copy.videoInfoMid2}
            <strong>{copy.videoInfoOrderBtn}</strong> (<strong>{copy.videoInfoSkip2}</strong>
            {copy.videoInfoMid3}
            <strong>{copy.videoInfoRatio1}</strong>
            {copy.videoInfoMid4}
            <strong>{copy.videoInfoRatio2}</strong>
            {copy.videoInfoMid5}
            <strong>{copy.videoInfoRatio3}</strong>
            {copy.videoInfoPost}
          </div>

          {loading && videos.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#475569]">{copy.loadingSlots}</div>
          ) : (
            <div className="space-y-6">
              {renderVideoSlotGroup([1, 2, 3, 4, 5], copy.sec15Title)}
              {renderVideoSlotGroup([6, 7, 8, 9, 10], copy.sec610Title)}
            </div>
          )}
        </div>

        {/* 4. 10 BARIS UPLOAD IKLAN BANNER */}
        <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_12px_32px_rgba(148,163,184,0.14)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-sky-100">
            <div className="space-y-1">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
                {copy.stepBadge4}
              </span>
              <h3 className="font-display text-base font-extrabold text-[#1E293B] flex items-center gap-2 pt-1">
                <ImageIcon className="w-4 h-4 text-[#0284C7]" />
                {copy.bannerSectionTitle} ({currentBrandBanners.length}/10)
              </h3>
            </div>
            <span className="text-xs text-[#475569]">{copy.bannerSectionHint}</span>
          </div>

          {loading && banners.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#475569]">{copy.loadingSlots}</div>
          ) : (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => {
                const item = bannerBySlot.get(slot);
                const busyKey = makeCompositeKey(activeBrandKey, slot);
                const slotErrKey = `b:${busyKey}`;
                const isUploading = Boolean(uploadingBanners[busyKey]);
                const isDeleting = Boolean(deletingBanners[busyKey]);
                const slotError = slotErrors[slotErrKey];
                const previewFailed = Boolean(failedPreviewKeys[slotErrKey]);

                return (
                  <div
                    key={`${activeBrandKey}-banner-row-${slot}`}
                    className="bg-white/95 rounded-3xl border border-sky-200 p-4 space-y-3 shadow-[0_10px_28px_rgba(148,163,184,0.14)]"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                          #{slot}
                        </div>

                        {isUploading ? (
                          <div className="w-full sm:w-52 md:w-60 aspect-[16/9] sm:aspect-[16/7] rounded-xl border-2 border-sky-300 bg-gradient-to-br from-[#E0F2FE] to-[#ECFDF5] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#0369A1] shrink-0 animate-pulse">
                            <Loader2 className="w-6 h-6 animate-spin text-[#0284C7]" />
                            <span>{copy.uploading}</span>
                          </div>
                        ) : item ? (
                          previewFailed ? (
                            <div className="w-full sm:w-52 md:w-60 aspect-[16/9] sm:aspect-[16/7] rounded-xl border-2 border-emerald-300 bg-[#ECFDF5] flex flex-col items-center justify-center px-3 text-center text-xs text-emerald-900 shrink-0 gap-1">
                              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                              <span className="font-bold">{copy.bannerSlotTitle(slot)}</span>
                            </div>
                          ) : (
                            <img
                              key={`${activeBrandKey}-ban-${slot}-${item.id}-${item.updatedAt}-${item.imageUrl}`}
                              src={item.imageUrl}
                              alt={copy.bannerAlt(slot)}
                              onError={() =>
                                setFailedPreviewKeys((prev) => ({ ...prev, [slotErrKey]: true }))
                              }
                              className="w-full sm:w-52 md:w-60 aspect-[16/9] sm:aspect-[16/7] rounded-xl bg-slate-50 object-contain border border-sky-200 shrink-0"
                            />
                          )
                        ) : (
                          <div className="w-full sm:w-52 md:w-60 aspect-[16/9] sm:aspect-[16/7] rounded-xl border-2 border-dashed border-sky-200 bg-[#F0F9FF] flex flex-col items-center justify-center text-xs text-[#475569] shrink-0">
                            <ImageIcon className="w-5 h-5 mb-1 text-[#0284C7]" />
                            {copy.bannerSlotEmpty(slot)}
                          </div>
                        )}

                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="font-display font-bold text-[#1E293B] text-sm">
                            {copy.bannerSlotTitle(slot)}
                            {item?.brandName ? ` · ${item.brandName}` : ''}
                          </p>
                          {item ? (
                            <div className="space-y-0.5 text-xs">
                              <p className="text-emerald-700 font-mono font-semibold tabular-nums">
                                {copy.bannerActiveMeta(formatBytes(item.fileSizeBytes))}
                              </p>
                              <p className="text-[#475569] font-medium tabular-nums">
                                {copy.packageLabel(getAdDurationLabel(item.packageMonths || 3))}
                                {item.expiresAt
                                  ? copy.validUntil(formatDateLocalized(item.expiresAt))
                                  : ''}
                              </p>
                            </div>
                          ) : (
                            <p className="text-xs text-[#475569]">{copy.bannerSlotHint}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch sm:self-center justify-end">
                        <label className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_6px_16px_rgba(125,211,252,0.3)] btn-pastel-spring">
                          {isUploading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              {copy.uploading}
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              {item ? copy.renewOrReplace : copy.uploadBanner}
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*,image/png,image/jpeg,image/webp"
                            disabled={isUploading}
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadBannerSlot(slot, f);
                            }}
                          />
                        </label>

                        {item && (
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteBannerSlot(slot)}
                            className="min-h-[44px] px-3.5 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap btn-pastel-spring"
                          >
                            <Trash2 className="w-4 h-4" />
                            {copy.deleteBtn}
                          </button>
                        )}
                      </div>
                    </div>

                    {slotError && (
                      <div
                        role="alert"
                        className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                        <span>{slotError}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. TOMBOL SAVE SETTINGAN IKLAN */}
        <div className="bg-gradient-to-r from-[#F0F9FF] via-[#ECFDF5] to-[#F5F3FF] rounded-3xl border-2 border-sky-300 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(125,211,252,0.22)]">
          <div className="space-y-1">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-sky-200 text-[#0369A1] text-xs font-bold">
              {copy.stepBadge5}
            </span>
            <p className="text-xs sm:text-sm text-[#334155] pt-1">{copy.saveFooterHint}</p>
          </div>

          <button
            type="submit"
            disabled={savingBrandSettings}
            className="min-h-[52px] px-8 py-3 rounded-full bg-gradient-to-r from-[#7DD3FC] via-[#38BDF8] to-[#6EE7B7] hover:brightness-[1.03] border border-sky-400 text-[#0F172A] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-[0_10px_24px_rgba(56,189,248,0.35)] disabled:opacity-60 btn-pastel-spring"
          >
            {savingBrandSettings ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {copy.savingBrandBtn}
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                {copy.saveBrandBtn}
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};
