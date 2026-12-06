import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { BRAND_AD_DURATION_OPTIONS } from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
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
import { isFirebaseConfigured } from '../services/firebase';
import {
  deleteDeveloperAdInFirestore,
  deleteStoreAdInFirestore,
  subscribeDeveloperAdsInFirestore,
  subscribeStoreAdsInFirestore,
  upsertDeveloperAdInFirestore,
  upsertStoreAdInFirestore,
} from '../services/firestoreSync';
import { dispatchLocalStoreSync } from '../utils/storeSync';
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

interface AdsCopy {
  errBrandRequired: string;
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
  step1Title: string;
  step1Subtitle: string;
  brandLabel: string;
  brandPlaceholder: string;
  durationLabel: string;
  durationNoticePre: string;
  durationNoticePost: string;
  viewActiveMaterials: (v: number, b: number) => string;
  submitBtn: string;
  changeBrandDuration: string;
  brandPrefix: string;
  notSet: string;
  durationPrefix: string;
  tabVideoLabel: (count: number) => string;
  tabBannerLabel: (count: number) => string;
  loadingSlots: string;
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
  sec15Hint: string;
  sec610Title: string;
  sec610Hint: string;
}

const ADS_COPY: Record<AppLanguage, AdsCopy> = {
  id: {
    errBrandRequired: 'Nama brand wajib diisi terlebih dahulu.',
    errUnreadableDuration: 'Durasi video tidak dapat dibaca.',
    errUnsupportedVideo: 'Format video tidak didukung browser. Gunakan MP4 atau WebM.',
    errLoadVideos: 'Gagal memuat video iklan.',
    errLoadBanners: 'Gagal memuat banner iklan.',
    errLoadMedia: 'Gagal memuat media iklan.',
    errStoreNotBound: 'Toko belum terhubung di perangkat.',
    errVideoMaxSize: (slot) => `Video Baris ${slot}: Ukuran file maksimal 100 MB.`,
    errVideoMaxDuration: () => 'Durasi video iklan maksimal adalah 3 menit!',
    errVideoSync: 'Gagal menyinkronkan video iklan ke server.',
    errVideoUpload: 'Gagal mengunggah video.',
    okVideoUploaded: (slot, brand, durLabel) =>
      `Video Baris ${slot}${brand ? ` (${brand})` : ''} paket ${durLabel} berhasil diunggah dan langsung aktif sebagai iklan full-screen bersuara (mendukung 9:16, 16:9 & 1:1).`,
    okVideoDeleted: (slot) => `Video Baris ${slot} dihapus.`,
    errVideoDelete: 'Gagal menghapus video.',
    errBannerMaxSize: (slot) => `Banner Baris ${slot}: Ukuran gambar maksimal 15 MB.`,
    errBannerSync: 'Gagal menyinkronkan banner iklan ke server.',
    errBannerUpload: 'Gagal mengunggah gambar banner.',
    okBannerUploaded: (slot, brand, durLabel) =>
      `Banner Baris ${slot}${brand ? ` (${brand})` : ''} paket ${durLabel} berhasil diunggah dan tampil di seluruh halaman konsumen.`,
    okBannerDeleted: (slot) => `Banner Baris ${slot} dihapus.`,
    errBannerDelete: 'Gagal menghapus banner.',
    videoSlotEmpty: (slot) => `Baris Video ${slot} Kosong`,
    videoSlotTitle: (slot) => `Video Iklan Baris ${slot}`,
    videoActiveMeta: (secs, size) =>
      `Aktif (Full-Screen · Suara Otomatis) · ${secs} detik · ${size}`,
    packageLabel: (durLabel) => `Paket ${durLabel}`,
    validUntil: (dateStr) => ` · Berlaku s/d ${dateStr}`,
    videoSlotHint:
      'Utama 1080×1920 px (9:16 Portrait Full-Screen), mendukung 16:9 & 1:1 · MP4/WebM maks 3 menit (180 detik).',
    uploading: 'Mengunggah...',
    renewOrReplace: 'Perpanjang / Ganti',
    uploadVideo: 'Upload Video',
    deleteBtn: 'Hapus',
    bannerSectionTitle: 'Baris 1–10 · Upload Gambar Banner Iklan',
    bannerSectionHint: 'Otomatis tampil bergantian di seluruh halaman menu konsumen',
    bannerAlt: (slot) => `Banner Iklan Baris ${slot}`,
    bannerSlotEmpty: (slot) => `Baris Banner ${slot} Kosong`,
    bannerSlotTitle: (slot) => `Banner Gambar Baris ${slot}`,
    bannerActiveMeta: (size) => `Aktif di Semua Halaman Konsumen · ${size}`,
    bannerSlotHint: 'Format JPG, PNG, atau WebP (disarankan rasio melebar 16:6 / 16:9).',
    uploadBanner: 'Upload Banner',
    countVideo: 'Video',
    countBanner: 'Banner',
    step1Title: 'Data Brand & Durasi Iklan Berbayar',
    step1Subtitle:
      'Masukkan nama brand dan pilih masa tayang iklan sebelum masuk ke menu upload Iklan Video & Iklan Banner.',
    brandLabel: 'Nama Brand',
    brandPlaceholder: 'Contoh: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Durasi Iklan',
    durationNoticePre: 'Konten iklan yang diunggah akan aktif selama ',
    durationNoticePost:
      '. Jika masa langganan brand berakhir dan tidak diperpanjang, iklan otomatis dihapus oleh sistem.',
    viewActiveMaterials: (v, b) => `Lihat Materi Iklan Aktif (${v} Video · ${b} Banner)`,
    submitBtn: 'Submit',
    changeBrandDuration: 'Ubah Brand / Durasi',
    brandPrefix: 'Brand:',
    notSet: 'Belum diisi',
    durationPrefix: 'Durasi Iklan:',
    tabVideoLabel: (count) => `Iklan Video (${count}/10 Baris)`,
    tabBannerLabel: (count) => `Iklan Banner (${count}/10 Baris)`,
    loadingSlots: 'Memuat slot iklan berbayar...',
    videoInfoPre: 'Video iklan diputar ',
    videoInfoStrong1: 'full-screen bersuara',
    videoInfoMid1: ' sebanyak 2 kali pada alur konsumen: saat membuka Katalog (',
    videoInfoSkip1: 'Skip Iklan',
    videoInfoMid2: ' setelah 5 detik) dan saat klik ',
    videoInfoOrderBtn: 'Submit Order',
    videoInfoSkip2: 'Skip Iklan',
    videoInfoMid3: ' setelah 10 detik). Rekomendasi utama: ',
    videoInfoRatio1: '1080×1920 px (9:16 portrait)',
    videoInfoMid4: ', mendukung ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' dan ',
    videoInfoRatio3: '1:1',
    videoInfoPost: ' tanpa terpotong.',
    sec15Title: 'Baris 1–5 · Video Iklan Masuk Katalog & Order (9:16 / 16:9 / 1:1)',
    sec15Hint:
      'Diputar saat konsumen masuk Katalog (Skip 5 detik) & bergantian saat Submit Order',
    sec610Title: 'Baris 6–10 · Video Iklan Tambahan & Submit Order (9:16 / 16:9 / 1:1)',
    sec610Hint:
      'Ikut antrean putar penuh bersuara saat Submit Order (Skip 10 detik) & rotasi Katalog',
  },
  zh: {
    errBrandRequired: '请先填写品牌名称。',
    errUnreadableDuration: '无法读取视频时长。',
    errUnsupportedVideo: '浏览器不支持该视频格式，请使用 MP4 或 WebM。',
    errLoadVideos: '加载视频广告失败。',
    errLoadBanners: '加载横幅广告失败。',
    errLoadMedia: '加载广告媒体失败。',
    errStoreNotBound: '设备尚未绑定门店。',
    errVideoMaxSize: (slot) => `第 ${slot} 行视频：文件大小不得超过 100 MB。`,
    errVideoMaxDuration: (slot, secs) =>
      `广告视频时长最长为 3 分钟（180 秒）！（第 ${slot} 行：${secs} 秒）`,
    errVideoSync: '同步视频广告到服务器失败。',
    errVideoUpload: '上传视频失败。',
    okVideoUploaded: (slot, brand, durLabel) =>
      `第 ${slot} 行视频${brand ? `（${brand}）` : ''}（${durLabel}套餐）上传成功，已作为全屏有声广告上线（支持 9:16、16:9 与 1:1）。`,
    okVideoDeleted: (slot) => `第 ${slot} 行视频已删除。`,
    errVideoDelete: '删除视频失败。',
    errBannerMaxSize: (slot) => `第 ${slot} 行横幅：图片大小不得超过 15 MB。`,
    errBannerSync: '同步横幅广告到服务器失败。',
    errBannerUpload: '上传横幅图片失败。',
    okBannerUploaded: (slot, brand, durLabel) =>
      `第 ${slot} 行横幅${brand ? `（${brand}）` : ''}（${durLabel}套餐）上传成功，将在所有顾客页面轮播展示。`,
    okBannerDeleted: (slot) => `第 ${slot} 行横幅已删除。`,
    errBannerDelete: '删除横幅失败。',
    videoSlotEmpty: (slot) => `第 ${slot} 行视频位空`,
    videoSlotTitle: (slot) => `第 ${slot} 行视频广告`,
    videoActiveMeta: (secs, size) => `已激活（全屏 · 自动有声） · ${secs} 秒 · ${size}`,
    packageLabel: (durLabel) => `${durLabel}套餐`,
    validUntil: (dateStr) => ` · 有效期至 ${dateStr}`,
    videoSlotHint:
      '推荐 1080×1920 像素（9:16 竖屏全屏），同时支持 16:9 与 1:1 · MP4/WebM 最长 3 分钟（180 秒）。',
    uploading: '上传中...',
    renewOrReplace: '续期 / 更换',
    uploadVideo: '上传视频',
    deleteBtn: '删除',
    bannerSectionTitle: '第 1–10 行 · 上传横幅广告图片',
    bannerSectionHint: '在顾客菜单所有页面自动轮播展示',
    bannerAlt: (slot) => `第 ${slot} 行横幅广告`,
    bannerSlotEmpty: (slot) => `第 ${slot} 行横幅位空`,
    bannerSlotTitle: (slot) => `第 ${slot} 行图片横幅`,
    bannerActiveMeta: (size) => `已在所有顾客页面激活 · ${size}`,
    bannerSlotHint: '支持 JPG、PNG 或 WebP 格式（建议宽屏比例 16:6 / 16:9）。',
    uploadBanner: '上传横幅',
    countVideo: '视频',
    countBanner: '横幅',
    step1Title: '品牌信息与付费广告时长',
    step1Subtitle: '请先输入品牌名称并选择广告展示周期，然后进入视频广告与横幅广告上传菜单。',
    brandLabel: '品牌名称',
    brandPlaceholder: '例如：Lactogen、Sweety、Cetaphil',
    durationLabel: '广告时长',
    durationNoticePre: '上传的广告内容将持续展示 ',
    durationNoticePost: '。若品牌订阅到期且未续费，系统将自动删除广告。',
    viewActiveMaterials: (v, b) => `查看已生效广告素材（${v} 视频 · ${b} 横幅）`,
    submitBtn: '下一步',
    changeBrandDuration: '修改品牌 / 时长',
    brandPrefix: '品牌：',
    notSet: '未填写',
    durationPrefix: '广告时长：',
    tabVideoLabel: (count) => `视频广告（${count}/10 行）`,
    tabBannerLabel: (count) => `横幅广告（${count}/10 行）`,
    loadingSlots: '正在加载付费广告位...',
    videoInfoPre: '视频广告将在顾客购物流程中以',
    videoInfoStrong1: '全屏有声模式',
    videoInfoMid1: '播放 2 次：进入商品目录时（5 秒后可点击',
    videoInfoSkip1: '跳过广告',
    videoInfoMid2: '）以及点击',
    videoInfoOrderBtn: '提交订单',
    videoInfoSkip2: '跳过广告',
    videoInfoMid3: '时（10 秒后可跳过）。主要推荐：',
    videoInfoRatio1: '1080×1920 px（9:16 竖屏）',
    videoInfoMid4: '，同时支持 ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' 和 ',
    videoInfoRatio3: '1:1',
    videoInfoPost: ' 无裁剪播放。',
    sec15Title: '第 1–5 行 · 目录入口与下单视频广告（9:16 / 16:9 / 1:1）',
    sec15Hint: '顾客进入目录时播放（5 秒可跳过）并在提交订单时轮流播放',
    sec610Title: '第 6–10 行 · 附加视频广告与下单轮播（9:16 / 16:9 / 1:1）',
    sec610Hint: '在提交订单时完整有声播放（10 秒可跳过）并参与目录轮播',
  },
  en: {
    errBrandRequired: 'Brand name is required first.',
    errUnreadableDuration: 'Unable to read video duration.',
    errUnsupportedVideo: 'Video format not supported by browser. Use MP4 or WebM.',
    errLoadVideos: 'Failed to load ad videos.',
    errLoadBanners: 'Failed to load ad banners.',
    errLoadMedia: 'Failed to load ad media.',
    errStoreNotBound: 'Store is not connected on this device.',
    errVideoMaxSize: (slot) => `Video Slot ${slot}: Maximum file size is 100 MB.`,
    errVideoMaxDuration: (slot, secs) =>
      `Maximum ad video duration is 3 minutes (180s)! (Slot ${slot}: ${secs}s)`,
    errVideoSync: 'Failed to sync ad video to server.',
    errVideoUpload: 'Failed to upload video.',
    okVideoUploaded: (slot, brand, durLabel) =>
      `Video Slot ${slot}${brand ? ` (${brand})` : ''} (${durLabel} plan) uploaded and now live as a full-screen ad with sound (supports 9:16, 16:9 & 1:1).`,
    okVideoDeleted: (slot) => `Video Slot ${slot} deleted.`,
    errVideoDelete: 'Failed to delete video.',
    errBannerMaxSize: (slot) => `Banner Slot ${slot}: Maximum image size is 15 MB.`,
    errBannerSync: 'Failed to sync ad banner to server.',
    errBannerUpload: 'Failed to upload banner image.',
    okBannerUploaded: (slot, brand, durLabel) =>
      `Banner Slot ${slot}${brand ? ` (${brand})` : ''} (${durLabel} plan) uploaded and live across all consumer pages.`,
    okBannerDeleted: (slot) => `Banner Slot ${slot} deleted.`,
    errBannerDelete: 'Failed to delete banner.',
    videoSlotEmpty: (slot) => `Video Slot ${slot} Empty`,
    videoSlotTitle: (slot) => `Ad Video Slot ${slot}`,
    videoActiveMeta: (secs, size) =>
      `Active (Full-Screen · Auto Sound) · ${secs}s · ${size}`,
    packageLabel: (durLabel) => `${durLabel} Plan`,
    validUntil: (dateStr) => ` · Valid until ${dateStr}`,
    videoSlotHint:
      'Recommended 1080×1920 px (9:16 Portrait Full-Screen), supports 16:9 & 1:1 · MP4/WebM max 3 min (180s).',
    uploading: 'Uploading...',
    renewOrReplace: 'Extend / Replace',
    uploadVideo: 'Upload Video',
    deleteBtn: 'Delete',
    bannerSectionTitle: 'Slots 1–10 · Upload Ad Banner Images',
    bannerSectionHint: 'Automatically rotates across all consumer menu pages',
    bannerAlt: (slot) => `Ad Banner Slot ${slot}`,
    bannerSlotEmpty: (slot) => `Banner Slot ${slot} Empty`,
    bannerSlotTitle: (slot) => `Image Banner Slot ${slot}`,
    bannerActiveMeta: (size) => `Active on All Consumer Pages · ${size}`,
    bannerSlotHint: 'JPG, PNG, or WebP format (recommended wide aspect ratio 16:6 / 16:9).',
    uploadBanner: 'Upload Banner',
    countVideo: 'Videos',
    countBanner: 'Banners',
    step1Title: 'Brand Info & Paid Ad Duration',
    step1Subtitle:
      'Enter the brand name and choose the ad campaign duration before uploading Ad Videos & Banners.',
    brandLabel: 'Brand Name',
    brandPlaceholder: 'Example: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Ad Duration',
    durationNoticePre: 'Uploaded ad content will stay active for ',
    durationNoticePost:
      '. If the brand subscription expires without renewal, ads are automatically removed by the system.',
    viewActiveMaterials: (v, b) => `View Active Ad Media (${v} Videos · ${b} Banners)`,
    submitBtn: 'Continue',
    changeBrandDuration: 'Change Brand / Duration',
    brandPrefix: 'Brand:',
    notSet: 'Not set',
    durationPrefix: 'Ad Duration:',
    tabVideoLabel: (count) => `Ad Videos (${count}/10 Slots)`,
    tabBannerLabel: (count) => `Ad Banners (${count}/10 Slots)`,
    loadingSlots: 'Loading paid ad slots...',
    videoInfoPre: 'Ad videos play ',
    videoInfoStrong1: 'full-screen with sound',
    videoInfoMid1: ' twice in the consumer flow: upon opening the Catalog (',
    videoInfoSkip1: 'Skip Ad',
    videoInfoMid2: ' after 5s) and on clicking ',
    videoInfoOrderBtn: 'Submit Order',
    videoInfoSkip2: 'Skip Ad',
    videoInfoMid3: ' after 10s). Primary recommendation: ',
    videoInfoRatio1: '1080×1920 px (9:16 portrait)',
    videoInfoMid4: ', also supports ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' and ',
    videoInfoRatio3: '1:1',
    videoInfoPost: ' without cropping.',
    sec15Title: 'Slots 1–5 · Catalog Entry & Order Ad Videos (9:16 / 16:9 / 1:1)',
    sec15Hint: 'Played when consumers open Catalog (5s Skip) & rotated on Submit Order',
    sec610Title: 'Slots 6–10 · Additional & Submit Order Ad Videos (9:16 / 16:9 / 1:1)',
    sec610Hint: 'Queued full-screen with sound on Submit Order (10s Skip) & Catalog rotation',
  },
  pt: {
    errBrandRequired: 'O nome da marca é obrigatório primeiro.',
    errUnreadableDuration: 'Não foi possível ler a duração do vídeo.',
    errUnsupportedVideo: 'Formato de vídeo não suportado pelo navegador. Use MP4 ou WebM.',
    errLoadVideos: 'Falha ao carregar os vídeos de anúncio.',
    errLoadBanners: 'Falha ao carregar os banners de anúncio.',
    errLoadMedia: 'Falha ao carregar a mídia de anúncio.',
    errStoreNotBound: 'A loja não está ligada neste dispositivo.',
    errVideoMaxSize: (slot) => `Vídeo Posição ${slot}: O tamanho máximo é 100 MB.`,
    errVideoMaxDuration: (slot, secs) =>
      `A duração máxima do vídeo de anúncio é de 3 minutos (180s)! (Posição ${slot}: ${secs}s)`,
    errVideoSync: 'Falha ao sincronizar vídeo de anúncio com o servidor.',
    errVideoUpload: 'Falha ao carregar o vídeo.',
    okVideoUploaded: (slot, brand, durLabel) =>
      `Vídeo Posição ${slot}${brand ? ` (${brand})` : ''} (plano ${durLabel}) carregado e ativo em ecrã inteiro com som (suporta 9:16, 16:9 e 1:1).`,
    okVideoDeleted: (slot) => `Vídeo Posição ${slot} eliminado.`,
    errVideoDelete: 'Falha ao eliminar vídeo.',
    errBannerMaxSize: (slot) => `Banner Posição ${slot}: O tamanho máximo é 15 MB.`,
    errBannerSync: 'Falha ao sincronizar banner de anúncio com o servidor.',
    errBannerUpload: 'Falha ao carregar imagem do banner.',
    okBannerUploaded: (slot, brand, durLabel) =>
      `Banner Posição ${slot}${brand ? ` (${brand})` : ''} (plano ${durLabel}) carregado e visível em todas as páginas do consumidor.`,
    okBannerDeleted: (slot) => `Banner Posição ${slot} eliminado.`,
    errBannerDelete: 'Falha ao eliminar banner.',
    videoSlotEmpty: (slot) => `Espaço de Vídeo ${slot} Vazio`,
    videoSlotTitle: (slot) => `Vídeo de Anúncio ${slot}`,
    videoActiveMeta: (secs, size) => `Ativo (Ecrã Inteiro · Som Automático) · ${secs}s · ${size}`,
    packageLabel: (durLabel) => `Plano ${durLabel}`,
    validUntil: (dateStr) => ` · Válido até ${dateStr}`,
    videoSlotHint:
      'Recomendado 1080×1920 px (9:16 Vertical Ecrã Inteiro), suporta 16:9 e 1:1 · MP4/WebM máx 3 min (180s).',
    uploading: 'A carregar...',
    renewOrReplace: 'Prolongar / Substituir',
    uploadVideo: 'Carregar Vídeo',
    deleteBtn: 'Eliminar',
    bannerSectionTitle: 'Posições 1–10 · Carregar Imagens de Banner',
    bannerSectionHint: 'Exibido em rotação automática em todas as páginas do menu',
    bannerAlt: (slot) => `Banner de Anúncio ${slot}`,
    bannerSlotEmpty: (slot) => `Espaço de Banner ${slot} Vazio`,
    bannerSlotTitle: (slot) => `Banner de Imagem ${slot}`,
    bannerActiveMeta: (size) => `Ativo em Todas as Páginas · ${size}`,
    bannerSlotHint: 'Formato JPG, PNG ou WebP (proporção recomendada 16:6 / 16:9).',
    uploadBanner: 'Carregar Banner',
    countVideo: 'Vídeos',
    countBanner: 'Banners',
    step1Title: 'Dados da Marca e Duração do Anúncio Pago',
    step1Subtitle:
      'Introduza o nome da marca e escolha a duração antes de carregar Vídeos e Banners.',
    brandLabel: 'Nome da Marca',
    brandPlaceholder: 'Exemplo: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Duração do Anúncio',
    durationNoticePre: 'O conteúdo carregado ficará ativo durante ',
    durationNoticePost:
      '. Se a subscrição expirar sem renovação, os anúncios são removidos automaticamente.',
    viewActiveMaterials: (v, b) => `Ver Anúncios Ativos (${v} Vídeos · ${b} Banners)`,
    submitBtn: 'Submeter',
    changeBrandDuration: 'Alterar Marca / Duração',
    brandPrefix: 'Marca:',
    notSet: 'Não definido',
    durationPrefix: 'Duração:',
    tabVideoLabel: (count) => `Anúncios Vídeo (${count}/10)`,
    tabBannerLabel: (count) => `Anúncios Banner (${count}/10)`,
    loadingSlots: 'A carregar espaços de anúncio...',
    videoInfoPre: 'Os vídeos são reproduzidos em ',
    videoInfoStrong1: 'ecrã inteiro com som',
    videoInfoMid1: ' 2 vezes no fluxo: ao abrir o Catálogo (',
    videoInfoSkip1: 'Saltar Anúncio',
    videoInfoMid2: ' após 5s) e ao clicar em ',
    videoInfoOrderBtn: 'Submeter Pedido',
    videoInfoSkip2: 'Saltar Anúncio',
    videoInfoMid3: ' após 10s). Recomendação principal: ',
    videoInfoRatio1: '1080×1920 px (9:16 vertical)',
    videoInfoMid4: ', suporta ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' e ',
    videoInfoRatio3: '1:1',
    videoInfoPost: ' sem cortes.',
    sec15Title: 'Posições 1–5 · Entrada no Catálogo e Pedidos (9:16 / 16:9 / 1:1)',
    sec15Hint: 'Reproduzido ao abrir o Catálogo (Saltar 5s) e alternado ao Submeter Pedido',
    sec610Title: 'Posições 6–10 · Vídeos Adicionais e Pedidos (9:16 / 16:9 / 1:1)',
    sec610Hint: 'Reproduzido em fila ao Submeter Pedido (Saltar 10s) e rotação no Catálogo',
  },
  ms: {
    errBrandRequired: 'Nama jenama wajib diisi terlebih dahulu.',
    errUnreadableDuration: 'Tempoh video tidak dapat dibaca.',
    errUnsupportedVideo: 'Format video tidak disokong pelayar. Gunakan MP4 atau WebM.',
    errLoadVideos: 'Gagal memuat video iklan.',
    errLoadBanners: 'Gagal memuat sepanduk iklan.',
    errLoadMedia: 'Gagal memuat media iklan.',
    errStoreNotBound: 'Kedai belum dihubungkan pada peranti ini.',
    errVideoMaxSize: (slot) => `Video Baris ${slot}: Saiz fail maksimum 100 MB.`,
    errVideoMaxDuration: (slot, secs) =>
      `Tempoh maksimum video iklan ialah 3 minit (180 saat)! (Baris ${slot}: ${secs} saat)`,
    errVideoSync: 'Gagal menyegerakkan video iklan ke pelayan.',
    errVideoUpload: 'Gagal memuat naik video.',
    okVideoUploaded: (slot, brand, durLabel) =>
      `Video Baris ${slot}${brand ? ` (${brand})` : ''} pakej ${durLabel} berjaya dimuat naik dan terus aktif sebagai iklan skrin penuh bersuara (menyokong 9:16, 16:9 & 1:1).`,
    okVideoDeleted: (slot) => `Video Baris ${slot} dipadam.`,
    errVideoDelete: 'Gagal memadam video.',
    errBannerMaxSize: (slot) => `Sepanduk Baris ${slot}: Saiz gambar maksimum 15 MB.`,
    errBannerSync: 'Gagal menyegerakkan sepanduk iklan ke pelayan.',
    errBannerUpload: 'Gagal memuat naik gambar sepanduk.',
    okBannerUploaded: (slot, brand, durLabel) =>
      `Sepanduk Baris ${slot}${brand ? ` (${brand})` : ''} pakej ${durLabel} berjaya dimuat naik dan dipaparkan di semua halaman pengguna.`,
    okBannerDeleted: (slot) => `Sepanduk Baris ${slot} dipadam.`,
    errBannerDelete: 'Gagal memadam sepanduk.',
    videoSlotEmpty: (slot) => `Baris Video ${slot} Kosong`,
    videoSlotTitle: (slot) => `Video Iklan Baris ${slot}`,
    videoActiveMeta: (secs, size) => `Aktif (Skrin Penuh · Suara Automatik) · ${secs} saat · ${size}`,
    packageLabel: (durLabel) => `Pakej ${durLabel}`,
    validUntil: (dateStr) => ` · Sah sehingga ${dateStr}`,
    videoSlotHint:
      'Utama 1080×1920 px (9:16 Potret Skrin Penuh), menyokong 16:9 & 1:1 · MP4/WebM maks 3 minit (180 saat).',
    uploading: 'Memuat naik...',
    renewOrReplace: 'Lanjutkan / Ganti',
    uploadVideo: 'Muat Naik Video',
    deleteBtn: 'Padam',
    bannerSectionTitle: 'Baris 1–10 · Muat Naik Gambar Sepanduk Iklan',
    bannerSectionHint: 'Dipaparkan secara automatik bergilir di semua halaman menu pengguna',
    bannerAlt: (slot) => `Sepanduk Iklan Baris ${slot}`,
    bannerSlotEmpty: (slot) => `Baris Sepanduk ${slot} Kosong`,
    bannerSlotTitle: (slot) => `Sepanduk Gambar Baris ${slot}`,
    bannerActiveMeta: (size) => `Aktif di Semua Halaman Pengguna · ${size}`,
    bannerSlotHint: 'Format JPG, PNG, atau WebP (disyorkan nisbah lebar 16:6 / 16:9).',
    uploadBanner: 'Muat Naik Sepanduk',
    countVideo: 'Video',
    countBanner: 'Sepanduk',
    step1Title: 'Maklumat Jenama & Tempoh Iklan Berbayar',
    step1Subtitle:
      'Masukkan nama jenama dan pilih tempoh tayangan iklan sebelum masuk ke menu muat naik Iklan Video & Sepanduk.',
    brandLabel: 'Nama Jenama',
    brandPlaceholder: 'Contoh: Lactogen, Sweety, Cetaphil',
    durationLabel: 'Tempoh Iklan',
    durationNoticePre: 'Kandungan iklan yang dimuat naik akan aktif selama ',
    durationNoticePost:
      '. Jika tempoh langganan jenama tamat tanpa lanjutan, iklan akan dipadam secara automatik.',
    viewActiveMaterials: (v, b) => `Lihat Bahan Iklan Aktif (${v} Video · ${b} Sepanduk)`,
    submitBtn: 'Hantar',
    changeBrandDuration: 'Tukar Jenama / Tempoh',
    brandPrefix: 'Jenama:',
    notSet: 'Belum diisi',
    durationPrefix: 'Tempoh Iklan:',
    tabVideoLabel: (count) => `Iklan Video (${count}/10 Baris)`,
    tabBannerLabel: (count) => `Iklan Sepanduk (${count}/10 Baris)`,
    loadingSlots: 'Memuat slot iklan berbayar...',
    videoInfoPre: 'Video iklan dimainkan secara ',
    videoInfoStrong1: 'skrin penuh bersuara',
    videoInfoMid1: ' sebanyak 2 kali dalam aliran pengguna: semasa membuka Katalog (',
    videoInfoSkip1: 'Langkau Iklan',
    videoInfoMid2: ' selepas 5 saat) dan semasa klik ',
    videoInfoOrderBtn: 'Hantar Pesanan',
    videoInfoSkip2: 'Langkau Iklan',
    videoInfoMid3: ' selepas 10 saat). Cadangan utama: ',
    videoInfoRatio1: '1080×1920 px (9:16 potret)',
    videoInfoMid4: ', menyokong ',
    videoInfoRatio2: '16:9',
    videoInfoMid5: ' dan ',
    videoInfoRatio3: '1:1',
    videoInfoPost: ' tanpa terpotong.',
    sec15Title: 'Baris 1–5 · Video Iklan Masuk Katalog & Pesanan (9:16 / 16:9 / 1:1)',
    sec15Hint: 'Dimainkan semasa pengguna masuk Katalog (Langkau 5 saat) & bergilir semasa Hantar Pesanan',
    sec610Title: 'Baris 6–10 · Video Iklan Tambahan & Hantar Pesanan (9:16 / 16:9 / 1:1)',
    sec610Hint: 'Turut dimainkan bersuara semasa Hantar Pesanan (Langkau 10 saat) & giliran Katalog',
  },
};

function readVideoDurationSeconds(
  file: File,
  errMessages: { unreadable: string; unsupported: string }
): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(dur) || dur <= 0) {
        reject(new Error(errMessages.unreadable));
        return;
      }
      resolve(dur);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(errMessages.unsupported));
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
  const { language, tr, getAdDurationLabel, formatDateLocalized } = useI18n();
  const copy = ADS_COPY[language];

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

  const remoteVideoSlotsRef = useRef<Set<number>>(new Set());
  const remoteBannerSlotsRef = useRef<Set<number>>(new Set());

  const handleSubmitBrandSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brandNameInput.trim();
    if (!cleanBrand) {
      setSetupError(copy.errBrandRequired);
      return;
    }
    setSetupError('');
    setMessage(null);
    setStep('upload_content');
  };

  const applyFirestoreSnapshot = useCallback(
    (payload: { videos: AdVideoRecord[]; banners: AdBannerRecord[] }) => {
      const nextRemoteVideoSlots = new Set(payload.videos.map((v) => v.slotNumber));
      const prevRemoteVideoSlots = remoteVideoSlotsRef.current;
      remoteVideoSlotsRef.current = nextRemoteVideoSlots;

      setVideos((prev) => {
        const videoMap = new Map<number, AdVideoRecord>();
        for (const item of prev) {
          if (
            prevRemoteVideoSlots.has(item.slotNumber) &&
            !nextRemoteVideoSlots.has(item.slotNumber)
          ) {
            continue;
          }
          videoMap.set(item.slotNumber, item);
        }
        for (const remote of payload.videos) {
          videoMap.set(remote.slotNumber, remote);
        }
        return Array.from(videoMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
      });

      const nextRemoteBannerSlots = new Set(payload.banners.map((b) => b.slotNumber));
      const prevRemoteBannerSlots = remoteBannerSlotsRef.current;
      remoteBannerSlotsRef.current = nextRemoteBannerSlots;

      setBanners((prev) => {
        const bannerMap = new Map<number, AdBannerRecord>();
        for (const item of prev) {
          if (
            prevRemoteBannerSlots.has(item.slotNumber) &&
            !nextRemoteBannerSlots.has(item.slotNumber)
          ) {
            continue;
          }
          bannerMap.set(item.slotNumber, item);
        }
        for (const remote of payload.banners) {
          bannerMap.set(remote.slotNumber, remote);
        }
        return Array.from(bannerMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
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
          return;
        }
        const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
        const canUseServer =
          Boolean(authToken && authToken !== 'offline-staff' && authToken !== 'offline-owner') &&
          isOnlineNow;

        let serverVideos: AdVideoRecord[] = [];
        let serverBanners: AdBannerRecord[] = [];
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
              const vData = await vRes.json();
              const bData = await bRes.json();
              serverVideos = (vData.videos || []) as AdVideoRecord[];
              serverBanners = (bData.banners || []) as AdBannerRecord[];
            }
          } catch {
            // Fallback to Firestore real-time listener / local device storage when offline
          }
        }

        const [localVideos, localBanners] = await Promise.all([
          listDeviceAdVideos(storeId),
          listDeviceAdBanners(storeId),
        ]);

        setVideos((prev) => {
          const videoMap = new Map<number, AdVideoRecord>();
          for (const v of prev) {
            if (remoteVideoSlotsRef.current.has(v.slotNumber)) videoMap.set(v.slotNumber, v);
          }
          for (const v of localVideos) videoMap.set(v.slotNumber, v);
          for (const v of serverVideos) videoMap.set(v.slotNumber, v);
          return Array.from(videoMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
        });
        setBanners((prev) => {
          const bannerMap = new Map<number, AdBannerRecord>();
          for (const b of prev) {
            if (remoteBannerSlotsRef.current.has(b.slotNumber)) bannerMap.set(b.slotNumber, b);
          }
          for (const b of localBanners) bannerMap.set(b.slotNumber, b);
          for (const b of serverBanners) bannerMap.set(b.slotNumber, b);
          return Array.from(bannerMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
        });
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        const snap = await loadDeveloperDeviceSnapshot();
        setVideos(snap.videos);
        setBanners(snap.banners);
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
            onUnauthorized?.();
            return;
          }

          let nextVideos: AdVideoRecord[] = [];
          let nextBanners: AdBannerRecord[] = [];
          if (vRes) {
            const vData = await vRes.json();
            if (!vRes.ok) throw new Error(vData.error ? tr(vData.error) : copy.errLoadVideos);
            nextVideos = (vData.videos || []) as AdVideoRecord[];
          }
          if (bRes) {
            const bData = await bRes.json();
            if (!bRes.ok) throw new Error(bData.error ? tr(bData.error) : copy.errLoadBanners);
            nextBanners = (bData.banners || []) as AdBannerRecord[];
          }

          setVideos((prev) => {
            const videoMap = new Map<number, AdVideoRecord>();
            for (const v of prev) {
              if (remoteVideoSlotsRef.current.has(v.slotNumber)) videoMap.set(v.slotNumber, v);
            }
            for (const v of nextVideos) videoMap.set(v.slotNumber, v);
            return Array.from(videoMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
          });
          setBanners((prev) => {
            const bannerMap = new Map<number, AdBannerRecord>();
            for (const b of prev) {
              if (remoteBannerSlotsRef.current.has(b.slotNumber)) bannerMap.set(b.slotNumber, b);
            }
            for (const b of nextBanners) bannerMap.set(b.slotNumber, b);
            return Array.from(bannerMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);
          });
        } catch (netErr: any) {
          if (developerLocalFallback) {
            const snap = await loadDeveloperDeviceSnapshot();
            setVideos((prev) => (prev.length > 0 ? prev : snap.videos));
            setBanners((prev) => (prev.length > 0 ? prev : snap.banners));
          } else {
            throw netErr;
          }
        }
      }
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errLoadMedia });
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
    tr,
    copy.errLoadVideos,
    copy.errLoadBanners,
    copy.errLoadMedia,
  ]);

  useEffect(() => {
    void loadAllAds();
  }, [loadAllAds]);

  // Real-time Firebase Firestore onSnapshot listener so uploaded/deleted ads appear instantaneously
  useEffect(() => {
    remoteVideoSlotsRef.current = new Set();
    remoteBannerSlotsRef.current = new Set();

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

  // --- VIDEO UPLOAD & DELETE ---

  const handleUploadVideoSlot = async (slot: number, file?: File) => {
    if (!file) return;
    setMessage(null);

    if (file.size > 100 * 1024 * 1024) {
      setMessage({
        type: 'err',
        text: copy.errVideoMaxSize(slot),
      });
      return;
    }

    setUploadingVideoSlot(slot);
    try {
      const duration = await readVideoDurationSeconds(file, {
        unreadable: copy.errUnreadableDuration,
        unsupported: copy.errUnsupportedVideo,
      });
      if (duration > 180) {
        setMessage({
          type: 'err',
          text: copy.errVideoMaxDuration(slot, Math.ceil(duration)),
        });
        setUploadingVideoSlot(null);
        return;
      }

      const cleanBrand = brandNameInput.trim().slice(0, 80);
      const packageMonths = selectedPackageMonths;
      let uploadedVideo: AdVideoRecord | null = null;

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        uploadedVideo = await saveDeviceAdVideo(storeId, slot, file, file.type || 'video/mp4', duration, {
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
            throw new Error(errData?.error ? tr(errData.error) : copy.errVideoSync);
          }
          const upData = await res.json().catch(() => ({}));
          if (upData?.video) {
            uploadedVideo = upData.video as AdVideoRecord;
            if (isFirebaseConfigured && storeId !== 999901) {
              await upsertStoreAdInFirestore(storeId, 'video', uploadedVideo);
            }
          }
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration, {
          brandName: cleanBrand,
          packageMonths,
        });
        const snap = await loadDeveloperDeviceSnapshot();
        uploadedVideo = snap.videos.find((v) => v.slotNumber === slot) || null;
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
        if (!res.ok) throw new Error(data.error ? tr(data.error) : copy.errVideoUpload);
        if (data?.video) {
          uploadedVideo = data.video as AdVideoRecord;
          if (isFirebaseConfigured) {
            await upsertDeveloperAdInFirestore('video', uploadedVideo);
          }
        }
        if (developerLocalFallback) {
          await saveDevAdVideoToDevice(slot, file, file.type || 'video/mp4', duration, {
            brandName: cleanBrand,
            packageMonths,
            expiresAt: data.video?.expiresAt || null,
          }).catch(() => {});
        }
      }

      if (uploadedVideo) {
        setVideos((prev) =>
          [...prev.filter((v) => v.slotNumber !== slot), uploadedVideo!].sort(
            (a, b) => a.slotNumber - b.slotNumber
          )
        );
      }

      setMessage({
        type: 'ok',
        text: copy.okVideoUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths)),
      });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `video-slot-${slot}`);
      }
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errVideoUpload });
    } finally {
      setUploadingVideoSlot(null);
    }
  };

  const handleDeleteVideoSlot = async (slot: number) => {
    setDeletingVideoSlot(slot);
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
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
        if (isFirebaseConfigured && storeId !== 999901) {
          await deleteStoreAdInFirestore(storeId, 'video', slot);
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
        if (!res.ok) throw new Error(data.error ? tr(data.error) : copy.errVideoDelete);
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('video', slot);
        }
        if (developerLocalFallback) {
          await deleteDevAdVideoFromDevice(slot).catch(() => {});
        }
      }
      remoteVideoSlotsRef.current.delete(slot);
      setVideos((prev) => prev.filter((v) => v.slotNumber !== slot));
      setMessage({ type: 'ok', text: copy.okVideoDeleted(slot) });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `video-delete-${slot}`);
      }
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errVideoDelete });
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
        text: copy.errBannerMaxSize(slot),
      });
      return;
    }

    setUploadingBannerSlot(slot);
    try {
      const cleanBrand = brandNameInput.trim().slice(0, 80);
      const packageMonths = selectedPackageMonths;
      let uploadedBanner: AdBannerRecord | null = null;

      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
        uploadedBanner = await saveDeviceAdBanner(storeId, slot, file, file.type || 'image/jpeg', {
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
            throw new Error(errData?.error ? tr(errData.error) : copy.errBannerSync);
          }
          const upData = await res.json().catch(() => ({}));
          if (upData?.banner) {
            uploadedBanner = upData.banner as AdBannerRecord;
            if (isFirebaseConfigured && storeId !== 999901) {
              await upsertStoreAdInFirestore(storeId, 'banner', uploadedBanner);
            }
          }
        }
      } else if (developerLocalFallback && authToken === 'offline-dev') {
        await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
          brandName: cleanBrand,
          packageMonths,
        });
        const snap = await loadDeveloperDeviceSnapshot();
        uploadedBanner = snap.banners.find((b) => b.slotNumber === slot) || null;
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
        if (!res.ok) throw new Error(data.error ? tr(data.error) : copy.errBannerUpload);
        if (data?.banner) {
          uploadedBanner = data.banner as AdBannerRecord;
          if (isFirebaseConfigured) {
            await upsertDeveloperAdInFirestore('banner', uploadedBanner);
          }
        }
        if (developerLocalFallback) {
          await saveDevAdBannerToDevice(slot, file, file.type || 'image/jpeg', {
            brandName: cleanBrand,
            packageMonths,
            expiresAt: data.banner?.expiresAt || null,
          }).catch(() => {});
        }
      }

      if (uploadedBanner) {
        setBanners((prev) =>
          [...prev.filter((b) => b.slotNumber !== slot), uploadedBanner!].sort(
            (a, b) => a.slotNumber - b.slotNumber
          )
        );
      }

      setMessage({
        type: 'ok',
        text: copy.okBannerUploaded(slot, cleanBrand, getAdDurationLabel(packageMonths)),
      });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `banner-slot-${slot}`);
      }
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errBannerUpload });
    } finally {
      setUploadingBannerSlot(null);
    }
  };

  const handleDeleteBannerSlot = async (slot: number) => {
    setDeletingBannerSlot(slot);
    setMessage(null);
    try {
      if (storageMode === 'device') {
        if (!storeId) throw new Error(copy.errStoreNotBound);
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
        if (isFirebaseConfigured && storeId !== 999901) {
          await deleteStoreAdInFirestore(storeId, 'banner', slot);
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
        if (!res.ok) throw new Error(data.error ? tr(data.error) : copy.errBannerDelete);
        if (isFirebaseConfigured) {
          await deleteDeveloperAdInFirestore('banner', slot);
        }
        if (developerLocalFallback) {
          await deleteDevAdBannerFromDevice(slot).catch(() => {});
        }
      }
      remoteBannerSlotsRef.current.delete(slot);
      setBanners((prev) => prev.filter((b) => b.slotNumber !== slot));
      setMessage({ type: 'ok', text: copy.okBannerDeleted(slot) });
      if (storeId) {
        dispatchLocalStoreSync('ads', storeId, `banner-delete-${slot}`);
      }
      onAdsChanged?.();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message ? tr(err.message) : copy.errBannerDelete });
    } finally {
      setDeletingBannerSlot(null);
    }
  };

  const videoBySlot = new Map(videos.map((v) => [v.slotNumber, v]));
  const bannerBySlot = new Map(banners.map((b) => [b.slotNumber, b]));

  const renderVideoSlots = (slots: number[], sectionTitle: string, sectionHint: string) => (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-sky-200/80">
        <h3 className="font-display text-base font-extrabold text-[#1E293B] flex items-center gap-2">
          <Film className="w-4 h-4 text-[#0284C7]" />
          {sectionTitle}
        </h3>
        <span className="text-xs text-[#475569]">{sectionHint}</span>
      </div>

      <div className="space-y-3">
        {slots.map((slot) => {
          const item = videoBySlot.get(slot);
          const isUploading = uploadingVideoSlot === slot;
          const isDeleting = deletingVideoSlot === slot;

          return (
            <div
              key={slot}
              className="bg-white/95 rounded-3xl border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  #{slot}
                </div>

                {isUploading ? (
                  <div className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-video rounded-xl border-2 border-sky-300 bg-gradient-to-br from-[#E0F2FE] to-[#ECFDF5] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#0369A1] shrink-0 animate-pulse">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0284C7]" />
                    <span>{copy.uploading}</span>
                  </div>
                ) : item ? (
                  <video
                    key={`${item.id}-${item.videoUrl}-${item.updatedAt}`}
                    src={item.videoUrl}
                    controls
                    playsInline
                    className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-video rounded-xl bg-slate-950 object-contain border border-sky-200 shrink-0"
                  />
                ) : (
                  <div className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-video rounded-xl border-2 border-dashed border-sky-200 bg-[#F0F9FF] flex flex-col items-center justify-center text-xs text-[#475569] shrink-0">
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
                    className="min-h-[44px] px-3.5 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap btn-pastel-spring"
                  >
                    <Trash2 className="w-4 h-4" />
                    {copy.deleteBtn}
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-sky-200/80">
        <h3 className="font-display text-base font-extrabold text-[#1E293B] flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-[#0284C7]" />
          {copy.bannerSectionTitle}
        </h3>
        <span className="text-xs text-[#475569]">{copy.bannerSectionHint}</span>
      </div>

      <div className="space-y-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => {
          const item = bannerBySlot.get(slot);
          const isUploading = uploadingBannerSlot === slot;
          const isDeleting = deletingBannerSlot === slot;

          return (
            <div
              key={slot}
              className="bg-white/95 rounded-3xl border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  #{slot}
                </div>

                {isUploading ? (
                  <div className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-[16/9] sm:aspect-[16/7] rounded-xl border-2 border-sky-300 bg-gradient-to-br from-[#E0F2FE] to-[#ECFDF5] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#0369A1] shrink-0 animate-pulse">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0284C7]" />
                    <span>{copy.uploading}</span>
                  </div>
                ) : item ? (
                  <img
                    key={`${item.id}-${item.imageUrl}-${item.updatedAt}`}
                    src={item.imageUrl}
                    alt={copy.bannerAlt(slot)}
                    className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-[16/9] sm:aspect-[16/7] rounded-xl bg-slate-50 object-contain border border-sky-200 shrink-0"
                  />
                ) : (
                  <div className="w-full sm:w-52 md:w-60 2xl:w-72 aspect-[16/9] sm:aspect-[16/7] rounded-xl border-2 border-dashed border-sky-200 bg-[#F0F9FF] flex flex-col items-center justify-center text-xs text-[#475569] shrink-0">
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
                    className="min-h-[44px] px-3.5 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap btn-pastel-spring"
                  >
                    <Trash2 className="w-4 h-4" />
                    {copy.deleteBtn}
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
    <section className="space-y-6 animate-pastel-enter">
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#1E293B]">{title}</h2>
          <p className="text-sm text-[#475569] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs font-mono font-semibold text-[#0369A1] tabular-nums bg-[#E0F2FE] border border-sky-200 px-3.5 py-2 rounded-full">
          <span>
            {videos.length}/10 {copy.countVideo}
          </span>
          <span>·</span>
          <span>
            {banners.length}/10 {copy.countBanner}
          </span>
        </div>
      </div>

      {/* STEP 1: BRAND NAME & AD DURATION (1 / 3 / 6 / 12 MONTHS) + SUBMIT */}
      {step === 'brand_setup' ? (
        <form
          onSubmit={handleSubmitBrandSetup}
          className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 space-y-6 shadow-[0_14px_36px_rgba(148,163,184,0.18)]"
        >
          <div className="flex items-center gap-3 border-b border-sky-100 pb-4">
            <span className="w-10 h-10 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                {copy.step1Title}
              </h3>
              <p className="text-xs sm:text-sm text-[#475569]">{copy.step1Subtitle}</p>
            </div>
          </div>

          {setupError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
            >
              {setupError}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label
                htmlFor="ad-brand-name"
                className="block text-sm font-semibold text-[#1E293B] mb-2"
              >
                {copy.brandLabel}
              </label>
              <div className="relative">
                <Tag className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ad-brand-name"
                  type="text"
                  maxLength={80}
                  value={brandNameInput}
                  onChange={(e) => {
                    setBrandNameInput(e.target.value);
                    if (setupError) setSetupError('');
                  }}
                  placeholder={copy.brandPlaceholder}
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-full border-2 border-sky-200 text-sm text-[#1E293B] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#38BDF8]"
                  required
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#1E293B] mb-2">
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
                          ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-sm'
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

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-sky-100">
            {videos.length > 0 || banners.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSetupError('');
                  setStep('upload_content');
                }}
                className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-semibold cursor-pointer btn-pastel-spring"
              >
                {copy.viewActiveMaterials(videos.length, banners.length)}
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="min-h-[48px] px-8 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-bold text-sm cursor-pointer shadow-[0_8px_20px_rgba(125,211,252,0.32)] btn-pastel-spring"
            >
              {copy.submitBtn}
            </button>
          </div>
        </form>
      ) : (
        /* STEP 2: IKLAN VIDEO (10 BARIS) & IKLAN BANNER (10 BARIS) */
        <div className="space-y-6">
          <div className="bg-white/95 rounded-3xl border border-sky-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => setStep('brand_setup')}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#1E293B] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0 btn-pastel-spring"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                {copy.changeBrandDuration}
              </button>

              <div className="text-[#475569]">
                <span>{copy.brandPrefix} </span>
                <strong className="text-[#1E293B]">
                  {brandNameInput.trim() || copy.notSet}
                </strong>
                <span className="mx-2 text-slate-300">|</span>
                <span>{copy.durationPrefix} </span>
                <strong className="text-[#0369A1] tabular-nums">
                  {getAdDurationLabel(selectedPackageMonths)}
                </strong>
              </div>
            </div>
          </div>

          {/* Menu Iklan Video (10 baris) & Menu Iklan Banner (10 baris) */}
          <div className="inline-flex flex-wrap gap-2 bg-white/95 p-1.5 rounded-3xl sm:rounded-full border border-sky-200 max-w-full shadow-[0_10px_28px_rgba(148,163,184,0.16)]">
            <button
              type="button"
              onClick={() => setMediaTab('video')}
              className={`min-h-[44px] px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                mediaTab === 'video'
                  ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] text-[#1E293B] shadow-xs'
                  : 'text-[#475569] hover:bg-sky-50'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>{copy.tabVideoLabel(videos.length)}</span>
            </button>

            <button
              type="button"
              onClick={() => setMediaTab('banner')}
              className={`min-h-[44px] px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                mediaTab === 'banner'
                  ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] text-[#1E293B] shadow-xs'
                  : 'text-[#475569] hover:bg-sky-50'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>{copy.tabBannerLabel(banners.length)}</span>
            </button>
          </div>

          {message && (
            <div
              className={`p-4 rounded-2xl border text-sm ${
                message.type === 'ok'
                  ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {message.text}
            </div>
          )}

          {loading && videos.length === 0 && banners.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-8 text-center text-sm text-[#475569]">
              {copy.loadingSlots}
            </div>
          ) : mediaTab === 'video' ? (
            <div className="space-y-8">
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
              {renderVideoSlots([1, 2, 3, 4, 5], copy.sec15Title, copy.sec15Hint)}
              {renderVideoSlots([6, 7, 8, 9, 10], copy.sec610Title, copy.sec610Hint)}
            </div>
          ) : (
            renderBannerSlots()
          )}
        </div>
      )}
    </section>
  );
};
