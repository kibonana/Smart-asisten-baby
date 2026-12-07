import type { AppLanguage } from '../types';
import type { DevTab } from '../../types';

export interface DeveloperPortalCopy {
  tabs: Record<DevTab, string>;
  adStatusStoreActive: (planLabel: string, dateStr: string) => string;
  adStatusStoreExpired: string;
  adStatusDevActive: string;
  adStatusUnset: string;
  errFirestorePermission: (path?: string) => string;

  // Notices, errors & activity logs
  errLoadVersion: string;
  okSaveApkVersion: (ver: string, code: number) => string;
  errSaveApkVersion: string;
  actUpdateApk: (ver: string, code: number) => string;
  actOfflineLogin: string;
  errSessionExpired: string;
  errSyncDev: string;
  okAutoRestored: string;
  errLoadDev: string;
  actOpenedMenu: (tabLabel: string) => string;
  errEnterDevPass: string;
  errWrongDevPass: string;
  errLoginFailed: string;
  okBackupExported: string;
  errBackupExport: string;
  okBackupRestored: (storesCount: number, mediaCount: number) => string;
  errBackupRestore: string;
  errRegStore: string;
  okStoreRegistered: (name: string, total: string) => string;
  actRegisteredStore: (name: string, userId: string) => string;
  okPricingSaved: string;
  actPricingUpdated: string;
  errPricingSave: string;
  okSalesCreated: (name: string, userId: string, region: string) => string;
  actSalesCreated: (name: string, userId: string) => string;
  errSalesCreate: string;
  okSalesEnabled: (name: string) => string;
  okSalesDisabled: (name: string) => string;
  actSalesToggled: (enabled: boolean, name: string) => string;
  errSalesStatus: string;
  okSalesPassUpdated: (name: string, userId: string) => string;
  actSalesPassUpdated: (name: string) => string;
  errSalesPassSave: string;
  reviewedByLabel: string;
  okReqApproved: (storeName: string, salesName: string, storeId: number) => string;
  actReqApproved: (storeName: string, salesName: string, storeId: number) => string;
  errReqApprove: string;
  defaultRejectReason: string;
  okReqRejected: (storeName: string) => string;
  actReqRejected: (storeName: string, salesName: string) => string;
  errReqReject: string;
  errAdActivate: string;
  okAdStoreActive: (planLabel: string, storeName: string) => string;
  actAdStoreActive: (planLabel: string, storeName: string) => string;
  okAdDevActiveStay: (storeName: string) => string;
  okAdDevActiveGo: (storeName: string) => string;
  actAdDevActive: (storeName: string) => string;
  errAdConfig: string;
  errRenewRequired: string;
  errRenewStaffPassMin: string;
  errRenewOwnerPassMin: string;
  errRenewSameUid: string;
  errRenewFailed: string;
  okRenewed: (storeName: string) => string;
  actRenewed: (storeName: string) => string;
  errRenewShort: string;
  errEditStore: string;
  okEditStore: (storeName: string) => string;
  actEditStore: (storeName: string) => string;
  errEditStoreData: string;
  errToggleStore: string;
  okStoreEnabled: (storeName: string) => string;
  okStoreDisabled: (storeName: string) => string;
  actStoreEnabled: (storeName: string) => string;
  actStoreDisabled: (storeName: string) => string;
  errStopSub: string;
  okSubStopped: (storeName: string) => string;
  actSubStopped: (storeName: string) => string;
  errStopSubShort: string;
  errDeleteStore: string;
  okStoreDeleted: (storeName: string) => string;
  actStoreDeleted: (storeName: string) => string;
  errDeletePermanent: string;
  actDevAdsUpdated: string;

  // Paid Ads Step helper
  paidAdsMenuFor: (storeName: string) => string;
  paidAdsMenuDesc: string;
  storeAdTitle: string;
  storeAdDesc: string;
  storeAdBtn: string;
  devAdTitle: string;
  devAdDesc: string;
  devAdBtn: string;
  skipAdNote: string;
  activatingBtn: string;
  skipAdBtn: string;
  storeAdPlanPrefix: string;
  storeAdPlanSub: (monthsLabel: string) => string;
  backToAdChoice: string;

  // Login Gate
  backToHome: string;
  gateTitle: string;
  gateSubtitle: string;
  gatePassLabel: string;
  gatePassPlaceholder: string;
  verifying: string;
  openDevPanelBtn: string;

  // Header & Banner
  panelTitle: string;
  panelSubtitle: string;
  btnPricingTitle: string;
  btnPricingLabel: string;
  btnApkTitle: string;
  btnApkLabel: string;
  btnBackupTitle: string;
  btnBackupLabel: string;
  btnRestoreLabel: string;
  btnHomeLabel: string;
  btnLogoutDev: string;
  deviceSyncTitle: string;
  offlineBadge: string;
  lastActivityLabel: string;

  // Tab Pelanggan
  tabPelangganTitle: string;
  tabPelangganSub: string;
  registerStoreBtn: string;
  thStoreName: string;
  thStaffOwnerId: string;
  thProducts: string;
  thSubStatus: string;
  thAdStatus: string;
  thExpires: string;
  thSettings: string;
  loadingStores: string;
  noStoresYet: string;
  staffPrefix: string;
  ownerPrefix: string;
  statusSubActive: string;
  statusDisabled: string;
  statusSubExpired: string;
  btnEdit: string;
  btnDisable: string;
  btnEnable: string;

  // Tab Antrean
  tabAntreanTitle: string;
  tabAntreanSub: string;
  filterPending: (n: number) => string;
  filterApproved: (n: number) => string;
  filterRejected: (n: number) => string;
  filterAll: (n: number) => string;
  emptyPendingReqs: string;
  emptyFilterReqs: string;
  badgePending: string;
  badgeApproved: (storeId?: number | null) => string;
  badgeRejected: string;
  submittedAt: (dt: string) => string;
  storeCredsTitle: string;
  staffUidLabel: string;
  ownerUidLabel: string;
  pkgCostTitle: string;
  storePkgLabel: string;
  adPkgLabel: string;
  adNoneLabel: string;
  extraDiscountLabel: string;
  finalTotalLabel: string;
  paymentNoteTitle: string;
  paymentProofTitle: string;
  paymentProofAlt: string;
  rejectionReasonLabel: string;
  btnReject: string;
  btnAcceptActivate: string;

  // Tab Sales
  tabSalesTitle: string;
  tabSalesSub: string;
  btnCloseSalesForm: string;
  btnNewSalesAccount: string;
  formCreateSalesTitle: string;
  salesUidInputLabel: string;
  salesUidPlaceholder: string;
  salesPassInputLabel: string;
  salesPassPlaceholder: string;
  salesNameInputLabel: string;
  salesNamePlaceholder: string;
  salesRegionInputLabel: string;
  salesRegionPlaceholder: string;
  btnCancel: string;
  btnSaving: string;
  btnSaveSales: string;
  thSalesName: string;
  thUserId: string;
  thSalesRegion: string;
  thActiveStores: string;
  thPendingCount: string;
  thStatus: string;
  emptySalesAccounts: string;
  badgeSalesActive: string;
  badgeSalesInactive: string;
  btnChangePassword: string;

  // Tab Berlangganan
  tabBerlanggananTitle: string;
  tabBerlanggananSub: string;
  emptyActiveSubscribers: string;
  cardPackageLabel: string;
  cardActiveStatus: string;
  cardValidUntil: string;
  cardPaidAdsLabel: string;
  cardSavedProducts: string;
  productsUnit: (n: number) => string;
  btnEditNamePass: string;
  btnManagePaidAds: string;
  btnStopPackage: string;

  // Tab Berhenti
  tabBerhentiTitle: string;
  tabBerhentiSub: string;
  renewTitleForm: (name: string) => string;
  renewTitlePlan: string;
  renewTitleAdsPrompt: string;
  renewTitleAdsPlan: string;
  renewSubtitle: (count: number) => string;
  renewStoreNameLabel: string;
  renewStaffUidLabel: string;
  renewStaffPassLabel: string;
  keepOldPassPlaceholder: string;
  renewOwnerUidLabel: string;
  ownerPlaceholder: string;
  renewOwnerPassLabel: string;
  btnProceedRenew: string;
  renewPlanActivateNote: (monthsLabel: string) => string;
  backToStoreData: string;
  emptyStoppedSubscribers: string;
  stoppedCardDisabled: string;
  stoppedCardExpired: string;
  stoppedSavedData: (n: number) => string;
  clickToRenew: string;

  // Tab Iklan
  devAdsManagerTitle: string;
  devAdsManagerSubtitle: string;
  perStoreAdTitle: string;
  perStoreAdSub: string;
  perStoreAdRowMeta: string;
  btnChooseAdPackage: string;

  // Tab Hapus
  tabHapusTitle: string;
  tabHapusSub: string;
  searchStorePlaceholder: string;
  emptyDeleteSearch: string;
  savedProductsCount: (n: number) => string;
  btnDeletePermanent: string;

  // Modals
  adModalTitle: (name: string) => string;
  adModalSub: string;
  adModalSection1: string;
  adModalActiveMonths: (monthsLabel: string) => string;
  adModalSection2: string;
  adModalSection2Sub: string;
  adModalUseDevAds: string;

  editModalTitle: (name: string) => string;
  editNewStaffPassLabel: string;
  keepPassPlaceholder: string;
  ownerMenuAccessTitle: string;
  editNewOwnerPassLabel: string;
  btnSaveChanges: string;

  deleteModalTitle: string;
  deleteModalDescPrefix: string;
  deleteModalDescSuffix: string;
  btnDeleting: string;
  btnConfirmDelete: string;

  apkModalTitle: string;
  apkModalSub: (ver: string, code: number) => string;
  apkModalLoading: string;
  apkLatestVerLabel: string;
  apkVerCodeLabel: string;
  apkUrlLabel: string;
  apkNotesLabel: string;
  apkNotesPlaceholder: string;
  apkForceLabel: string;
  apkForceDesc: string;
  btnSaveFirestore: string;

  pricingModalTitle: string;
  pricingModalSub: string;
  pricingSection1: string;
  pricingSection1Sub: string;
  pricingSection2: string;
  pricingSection2Sub: string;
  pricingPkgNameLabel: string;
  pricingBasePriceLabel: string;
  pricingDiscountToggleLabel: string;
  pricingDiscountActive: string;
  pricingDiscountInactive: string;
  pricingDiscountTypeLabel: string;
  pricingDiscountValLabel: string;
  pricingFinalPricePreview: string;
  pricingSaveAmount: (amt: string) => string;
  pricingNoDiscountApplied: string;
  pricingResetDefaultBtn: string;
  pricingErrEmptyName: string;
  pricingStoreDiscLabel: string;
  pricingStoreDiscValLabel: string;
  pricingAdDiscLabel: string;
  pricingAdDiscValLabel: string;
  discNone: string;
  discPercent: string;
  discNominal: string;
  btnSavePricing: string;

  resetSalesModalTitle: (name: string) => string;
  resetSalesUidPrefix: string;
  resetSalesNewPassLabel: string;
  btnSavePassword: string;

  approveModalTitle: (name: string) => string;
  approveSubPlanLabel: string;
  approveAdModeLabel: string;
  approveAdStoreOpt: string;
  approveAdDevOpt: string;
  approveAdNoneOpt: string;
  approveAdDurLabel: string;
  approveExtraDiscLabel: string;
  approveDiscValLabel: string;
  approvePayNoteLabel: string;
  approveTotalLabel: string;
  approvingStoreBtn: string;
  btnConfirmAccept: string;

  rejectModalTitle: (name: string) => string;
  rejectReasonInputLabel: string;
  rejectReasonPlaceholder: string;
  btnProcessing: string;
  btnConfirmReject: string;
}

export const DEVELOPER_PORTAL_COPY: Record<AppLanguage, DeveloperPortalCopy> = {
  id: {
    tabs: {
      pelanggan: 'Pelanggan',
      antrean: 'Antrean Pengajuan',
      sales: 'Akun Sales',
      berlangganan: 'Toko Berlangganan',
      berhenti: 'Toko Berhenti Berlangganan',
      iklan: 'Iklan Berbayar',
      hapus: 'Hapus Konsumen',
    },
    adStatusStoreActive: (planLabel, dateStr) => `Iklan Toko (${planLabel}) s/d ${dateStr}`,
    adStatusStoreExpired: 'Paket Iklan Toko Habis',
    adStatusDevActive: 'Iklan Pengembang Aktif',
    adStatusUnset: 'Belum Diatur',
    errFirestorePermission: (path) =>
      `Akses Firestore ditolak${path ? ` (${path})` : ''}. Pastikan aturan Firebase sudah aktif dan coba lagi.`,
    errLoadVersion: 'Gagal memuat pengaturan versi dari Firebase.',
    okSaveApkVersion: (ver, code) =>
      `Pengaturan update APK v${ver} (Build #${code}) berhasil disimpan ke Firebase Firestore.`,
    errSaveApkVersion: 'Gagal menyimpan pengaturan update APK.',
    actUpdateApk: (ver, code) => `Memperbarui konfigurasi update APK v${ver} (#${code})`,
    actOfflineLogin: 'Masuk panel Pengembang (Mode Offline)',
    errSessionExpired: 'Sesi Pengembang telah berakhir. Silakan masuk kembali.',
    errSyncDev: 'Gagal menyinkronkan data pengembang.',
    okAutoRestored:
      'Data toko & iklan Pengembang otomatis dipulihkan dan disinkronkan dari perangkat Pengembang.',
    errLoadDev: 'Gagal memuat data pengembang.',
    actOpenedMenu: (label) => `Membuka menu ${label}`,
    errEnterDevPass: 'Masukkan password pengembang.',
    errWrongDevPass: 'Password pengembang salah.',
    errLoginFailed: 'Gagal masuk.',
    okBackupExported:
      'File backup seluruh data Pengembang berhasil diunduh dari perangkat ini.',
    errBackupExport: 'Gagal membuat file backup Pengembang.',
    okBackupRestored: (storesCount, mediaCount) =>
      `Berhasil memulihkan ${storesCount} data toko dan ${mediaCount} media iklan ke perangkat ini.`,
    errBackupRestore: 'Gagal memulihkan file backup Pengembang.',
    errRegStore: 'Gagal mendaftarkan toko.',
    okStoreRegistered: (name, total) =>
      `Toko "${name}" berhasil didaftarkan dan langsung aktif (Total: ${total}).`,
    actRegisteredStore: (name, userId) => `Mendaftarkan toko baru "${name}" (${userId})`,
    okPricingSaved:
      'Pengaturan harga Paket Toko, Paket Iklan, dan Promo Diskon berhasil disimpan dan langsung sinkron ke Sales.',
    actPricingUpdated: 'Memperbarui harga paket toko, paket iklan & diskon',
    errPricingSave: 'Gagal menyimpan pengaturan harga.',
    okSalesCreated: (name, userId, region) =>
      `Akun Sales "${name}" (${userId}) untuk wilayah ${region} berhasil dibuat.`,
    actSalesCreated: (name, userId) => `Membuat akun Sales "${name}" (${userId})`,
    errSalesCreate: 'Gagal membuat akun Sales.',
    okSalesEnabled: (name) => `Akun Sales "${name}" diaktifkan kembali.`,
    okSalesDisabled: (name) => `Akun Sales "${name}" dinonaktifkan.`,
    actSalesToggled: (enabled, name) =>
      `${enabled ? 'Mengaktifkan' : 'Menonaktifkan'} akun Sales "${name}"`,
    errSalesStatus: 'Gagal mengubah status akun Sales.',
    okSalesPassUpdated: (name, userId) =>
      `Password login Sales "${name}" (${userId}) berhasil diperbarui.`,
    actSalesPassUpdated: (name) => `Mengganti password akun Sales "${name}"`,
    errSalesPassSave: 'Gagal mengganti password Sales.',
    reviewedByLabel: 'Pengembang',
    okReqApproved: (storeName, salesName, storeId) =>
      `Pengajuan toko "${storeName}" dari Sales ${salesName} berhasil DISETUJUI & DIAKTIFKAN (Store ID #${storeId}). Pemilik & Pegawai toko sudah dapat langsung login.`,
    actReqApproved: (storeName, salesName, storeId) =>
      `Menyetujui pendaftaran toko "${storeName}" (Sales: ${salesName}) -> Store ID #${storeId}`,
    errReqApprove: 'Gagal menyetujui pengajuan toko.',
    defaultRejectReason: 'Data pengajuan belum memenuhi persyaratan.',
    okReqRejected: (storeName) => `Pengajuan toko "${storeName}" ditandai Ditolak.`,
    actReqRejected: (storeName, salesName) =>
      `Menolak pengajuan toko "${storeName}" (${salesName})`,
    errReqReject: 'Gagal menolak pengajuan toko.',
    errAdActivate: 'Gagal mengaktifkan paket iklan.',
    okAdStoreActive: (planLabel, storeName) =>
      `Paket Iklan Toko (${planLabel}) untuk "${storeName}" aktif! Menu Iklan Berbayar (10 Video + 10 Banner Gambar) otomatis muncul di portal Pegawai Toko tersebut.`,
    actAdStoreActive: (planLabel, storeName) =>
      `Mengaktifkan paket Iklan Toko (${planLabel}) untuk "${storeName}"`,
    okAdDevActiveStay: (storeName) =>
      `Toko "${storeName}" aktif dan fitur Iklan Pengembang otomatis diaktifkan.`,
    okAdDevActiveGo: (storeName) =>
      `Mode Iklan Pengembang diaktifkan untuk "${storeName}". Silakan unggah hingga 10 video & 10 banner gambar pengembang di bawah ini.`,
    actAdDevActive: (storeName) => `Mengaktifkan Iklan Pengembang untuk "${storeName}"`,
    errAdConfig: 'Gagal mengatur iklan berbayar.',
    errRenewRequired: 'Nama toko dan User ID pegawai wajib diisi.',
    errRenewStaffPassMin: 'Password pegawai baru minimal 4 karakter.',
    errRenewOwnerPassMin: 'Password Menu Owner baru minimal 4 karakter.',
    errRenewSameUid: 'User ID Pegawai Toko dan User ID Menu Owner tidak boleh sama.',
    errRenewFailed: 'Gagal memperpanjang berlangganan.',
    okRenewed: (storeName) =>
      `Langganan "${storeName}" berhasil diperpanjang! Pilih opsi Iklan Berbayar di bawah atau lewati.`,
    actRenewed: (storeName) => `Memperpanjang langganan toko "${storeName}"`,
    errRenewShort: 'Gagal memperpanjang langganan.',
    errEditStore: 'Gagal memperbarui toko.',
    okEditStore: (storeName) => `Data toko "${storeName}" berhasil diperbarui.`,
    actEditStore: (storeName) => `Memperbarui data toko "${storeName}"`,
    errEditStoreData: 'Gagal memperbarui data toko.',
    errToggleStore: 'Gagal mengubah status toko.',
    okStoreEnabled: (storeName) => `Toko "${storeName}" diaktifkan kembali.`,
    okStoreDisabled: (storeName) =>
      `Toko "${storeName}" dinonaktifkan (tidak dapat diakses sampai diaktifkan).`,
    actStoreEnabled: (storeName) => `Mengaktifkan kembali toko "${storeName}"`,
    actStoreDisabled: (storeName) => `Menonaktifkan sementara toko "${storeName}"`,
    errStopSub: 'Gagal menghentikan paket langganan.',
    okSubStopped: (storeName) =>
      `Masa paket "${storeName}" dihentikan dan dipindahkan ke daftar Toko Berhenti Berlangganan.`,
    actSubStopped: (storeName) => `Menghentikan paket langganan "${storeName}"`,
    errStopSubShort: 'Gagal menghentikan langganan.',
    errDeleteStore: 'Gagal menghapus toko.',
    okStoreDeleted: (storeName) =>
      `Seluruh data "${storeName}" telah dihapus permanen dari penyimpanan.`,
    actStoreDeleted: (storeName) => `Menghapus permanen data toko "${storeName}"`,
    errDeletePermanent: 'Gagal menghapus permanen.',
    actDevAdsUpdated: 'Memperbarui media Iklan Pengembang',

    paidAdsMenuFor: (name) => `Menu Iklan Berbayar untuk “${name}”`,
    paidAdsMenuDesc:
      'Pilih jenis iklan video yang akan tampil di bagian atas & bawah halaman utama aplikasi (menggantikan gambar bayi):',
    storeAdTitle: 'Iklan Toko',
    storeAdDesc:
      'Pilih paket iklan toko (3, 6, atau 12 bulan). Setelah dipilih, menu Iklan Berbayar (10 video + 10 banner gambar) otomatis muncul di portal Pegawai Toko.',
    storeAdBtn: 'Pilih Paket Iklan Toko →',
    devAdTitle: 'Iklan Pengembang',
    devAdDesc:
      'Pengembang mengelola langsung hingga 10 video (maks. 3 menit) & 10 banner gambar iklan yang tayang otomatis di beranda toko.',
    devAdBtn: 'Buka Upload Iklan Pengembang →',
    skipAdNote:
      'Jika dilewati, fitur Iklan Pengembang otomatis diaktifkan untuk toko ini.',
    activatingBtn: 'Mengaktifkan...',
    skipAdBtn: 'Lewati (Tanpa Paket Iklan)',
    storeAdPlanPrefix: 'Iklan Toko',
    storeAdPlanSub: (m) => `Aktifkan fitur 10 video di menu Pegawai Toko (${m})`,
    backToAdChoice: '← Kembali ke Pilihan Iklan Toko / Pengembang',

    backToHome: 'Kembali ke Beranda',
    gateTitle: 'Akses Pengembang',
    gateSubtitle:
      'Area ini terkunci khusus Pemilik Aplikasi untuk mendaftarkan toko pelanggan, mengatur paket langganan, iklan berbayar, serta mengelola akses seluruh toko.',
    gatePassLabel: 'Password Pengembang',
    gatePassPlaceholder: 'Masukkan password pengembang...',
    verifying: 'Memverifikasi...',
    openDevPanelBtn: 'Buka Panel Pengembang',

    panelTitle: 'Panel Pengembang & Pemilik Aplikasi',
    panelSubtitle:
      'Kelola database toko pelanggan, antrean pengajuan Sales, harga paket, iklan, dan akun.',
    btnPricingTitle: 'Atur harga Paket Toko, Paket Iklan Berbayar, dan promo diskon',
    btnPricingLabel: 'Harga & Diskon',
    btnApkTitle: 'Atur versi APK terbaru di Firebase Firestore (app_config/version_info)',
    btnApkLabel: 'Update APK',
    btnBackupTitle: 'Simpan cadangan seluruh data Pengembang ke file',
    btnBackupLabel: 'Backup Data',
    btnRestoreLabel: 'Pulihkan Backup',
    btnHomeLabel: 'Beranda',
    btnLogoutDev: 'Keluar Pengembang',
    deviceSyncTitle: 'Data Pengembang Tersimpan Otomatis di Perangkat Ini',
    offlineBadge: 'Mode Offline',
    lastActivityLabel: 'Aktivitas Terakhir:',

    tabPelangganTitle: 'Database Toko Pelanggan',
    tabPelangganSub:
      'Setiap toko memiliki nama toko, user ID pegawai, dan penyimpanan data yang sepenuhnya terpisah.',
    registerStoreBtn: 'Register Toko',
    thStoreName: 'Nama Toko',
    thStaffOwnerId: 'User ID Pegawai & Owner',
    thProducts: 'Produk',
    thSubStatus: 'Status Langganan',
    thAdStatus: 'Status Iklan',
    thExpires: 'Berakhir',
    thSettings: 'Pengaturan',
    loadingStores: 'Memuat data toko...',
    noStoresYet: 'Belum ada toko terdaftar. Klik “Register Toko” untuk memulai.',
    staffPrefix: 'Pegawai:',
    ownerPrefix: 'Owner:',
    statusSubActive: 'Aktif Berlangganan',
    statusDisabled: 'Dinonaktifkan',
    statusSubExpired: 'Paket Habis',
    btnEdit: 'Edit',
    btnDisable: 'Nonaktifkan',
    btnEnable: 'Aktifkan',

    tabAntreanTitle: 'Antrean Pengajuan Toko dari Sales',
    tabAntreanSub:
      'Setiap pendaftaran yang dikirim Sales masuk ke antrean ini dengan status belum aktif. Klik Accept untuk mengaktifkan akun toko ke database.',
    filterPending: (n) => `Menunggu (${n})`,
    filterApproved: (n) => `Aktif (${n})`,
    filterRejected: (n) => `Ditolak (${n})`,
    filterAll: (n) => `Semua (${n})`,
    emptyPendingReqs: 'Belum ada pengajuan toko baru yang menunggu persetujuan.',
    emptyFilterReqs: 'Belum ada data pengajuan toko pada kategori ini.',
    badgePending: 'Menunggu Persetujuan',
    badgeApproved: (id) => `Aktif / Disetujui${id ? ` (#${id})` : ''}`,
    badgeRejected: 'Ditolak',
    submittedAt: (dt) => `Diajukan pada ${dt}`,
    storeCredsTitle: 'Kredensial Toko',
    staffUidLabel: 'User ID Pegawai:',
    ownerUidLabel: 'User ID Owner:',
    pkgCostTitle: 'Paket & Biaya',
    storePkgLabel: 'Toko:',
    adPkgLabel: 'Iklan:',
    adNoneLabel: 'Tanpa Iklan',
    extraDiscountLabel: 'Tambahan Diskon:',
    finalTotalLabel: 'Total Akhir:',
    paymentNoteTitle: 'Catatan Pembayaran:',
    paymentProofTitle: 'Klik untuk perbesar bukti pembayaran',
    paymentProofAlt: 'Bukti pembayaran',
    rejectionReasonLabel: 'Alasan Penolakan:',
    btnReject: 'Tolak',
    btnAcceptActivate: 'Accept & Aktifkan',

    tabSalesTitle: 'Manajemen Akun Sales',
    tabSalesSub:
      'Buat dan kelola User ID & Password tim Sales. Sales hanya dapat mengajukan pendaftaran toko baru dan memantau status pengajuannya sendiri.',
    btnCloseSalesForm: 'Tutup Form Sales',
    btnNewSalesAccount: 'Buat Akun Sales Baru',
    formCreateSalesTitle: 'Buat Akun Sales Baru',
    salesUidInputLabel: 'User ID / Username Sales *',
    salesUidPlaceholder: 'Contoh: sales_andi',
    salesPassInputLabel: 'Password Sales *',
    salesPassPlaceholder: 'Minimal 4 karakter',
    salesNameInputLabel: 'Nama Lengkap Sales *',
    salesNamePlaceholder: 'Contoh: Andi Pratama',
    salesRegionInputLabel: 'Wilayah / Daerah Tugas *',
    salesRegionPlaceholder: 'Contoh: Jakarta Selatan',
    btnCancel: 'Batal',
    btnSaving: 'Menyimpan...',
    btnSaveSales: 'Simpan Akun Sales',
    thSalesName: 'Nama Sales',
    thUserId: 'User ID',
    thSalesRegion: 'Wilayah Tugas',
    thActiveStores: 'Toko Aktif',
    thPendingCount: 'Menunggu',
    thStatus: 'Status',
    emptySalesAccounts:
      'Belum ada akun Sales terdaftar. Klik “Buat Akun Sales Baru” untuk menambahkan.',
    badgeSalesActive: 'Aktif',
    badgeSalesInactive: 'Nonaktif',
    btnChangePassword: 'Ganti Password',

    tabBerlanggananTitle: 'Toko yang Berlangganan',
    tabBerlanggananSub:
      'Daftar toko dengan paket aktif. Jika masa langganan habis atau dinonaktifkan, toko otomatis berpindah ke menu Toko Berhenti Berlangganan.',
    emptyActiveSubscribers: 'Belum ada toko yang sedang berlangganan aktif.',
    cardPackageLabel: 'Paket:',
    cardActiveStatus: 'Aktif',
    cardValidUntil: 'Berlaku hingga:',
    cardPaidAdsLabel: 'Iklan Berbayar:',
    cardSavedProducts: 'Data Produk Tersimpan:',
    productsUnit: (n) => `${n} produk`,
    btnEditNamePass: 'Edit Nama / Password',
    btnManagePaidAds: 'Atur Iklan Berbayar',
    btnStopPackage: 'Hentikan Paket',

    tabBerhentiTitle: 'Toko Berhenti Berlangganan',
    tabBerhentiSub:
      'Toko yang paketnya habis atau dinonaktifkan otomatis muncul di sini. Seluruh data produk dan stok tetap utuh. Klik nama toko untuk langsung memperpanjang.',
    renewTitleForm: (name) => `Perpanjang Langganan · ${name}`,
    renewTitlePlan: 'Pilih Paket Perpanjangan Langganan',
    renewTitleAdsPrompt: 'Menu Iklan Berbayar',
    renewTitleAdsPlan: 'Pilih Paket Iklan Toko',
    renewSubtitle: (count) =>
      `Data register toko sudah terisi otomatis dari data sebelumnya. Seluruh ${count} produk dan update pegawai tetap utuh.`,
    renewStoreNameLabel: 'Nama Toko *',
    renewStaffUidLabel: 'User ID Menu Pegawai Toko *',
    renewStaffPassLabel: 'Password Pegawai Baru (Opsional)',
    keepOldPassPlaceholder: 'Kosongkan agar pakai password lama',
    renewOwnerUidLabel: 'User ID Menu Owner',
    ownerPlaceholder: 'Contoh: owner_toko',
    renewOwnerPassLabel: 'Password Menu Owner Baru (Opsional)',
    btnProceedRenew: 'Lanjutkan Berlangganan',
    renewPlanActivateNote: (m) => `Aktifkan kembali akun untuk ${m}`,
    backToStoreData: '← Kembali ke Data Toko',
    emptyStoppedSubscribers: 'Tidak ada toko yang berhenti berlangganan saat ini.',
    stoppedCardDisabled: 'Akun Dinonaktifkan',
    stoppedCardExpired: 'Masa Paket Habis',
    stoppedSavedData: (n) => `Data tersimpan utuh: ${n} produk`,
    clickToRenew: 'Klik untuk Perpanjang Langganan →',

    devAdsManagerTitle: 'Iklan Pengembang (10 Video Maks. 3 Menit & 10 Banner Gambar)',
    devAdsManagerSubtitle:
      'Video (16:9 suara otomatis) tampil di atas dan bawah hero beranda, sedangkan gambar banner tampil di bagian paling bawah beranda bagi toko dengan mode Iklan Pengembang.',
    perStoreAdTitle: 'Pengaturan Iklan Toko vs Iklan Pengembang per Toko',
    perStoreAdSub:
      'Aktifkan paket Iklan Toko (3/6/12 bulan) agar pegawai toko memiliki menu Iklan Berbayar sendiri, atau gunakan Iklan Pengembang.',
    perStoreAdRowMeta: 'Status Iklan:',
    btnChooseAdPackage: 'Pilih Paket Iklan',

    tabHapusTitle: 'Hapus Konsumen (Pelanggan Toko Terdaftar)',
    tabHapusSub:
      'Cari nama toko atau User ID pelanggan terdaftar. Menghapus permanen akan menghapus seluruh penyimpanan data toko tersebut (produk, stok, foto, video iklan, dan laporan).',
    searchStorePlaceholder: 'Cari nama toko atau User ID...',
    emptyDeleteSearch: 'Tidak ada pelanggan terdaftar yang cocok dengan pencarian.',
    savedProductsCount: (n) => `${n} produk tersimpan`,
    btnDeletePermanent: 'Hapus Permanen',

    adModalTitle: (name) => `Iklan Berbayar · ${name}`,
    adModalSub: 'Pilih paket Iklan Toko atau alihkan ke Iklan Pengembang.',
    adModalSection1: '1. Paket Iklan Toko (Buka di Menu Pegawai)',
    adModalActiveMonths: (m) => `Aktif ${m}`,
    adModalSection2: '2. Mode Iklan Pengembang',
    adModalSection2Sub: 'Menampilkan 10 video promosi yang diunggah oleh Pengembang.',
    adModalUseDevAds: 'Pakai Iklan Pengembang',

    editModalTitle: (name) => `Ubah Data Toko · ${name}`,
    editNewStaffPassLabel: 'Atur Password Pegawai Baru (Opsional)',
    keepPassPlaceholder: 'Kosongkan jika tidak mengubah password',
    ownerMenuAccessTitle: 'Akses Menu Owner',
    editNewOwnerPassLabel: 'Atur Password Owner Baru (Opsional)',
    btnSaveChanges: 'Simpan Perubahan',

    deleteModalTitle: 'Hapus Permanen Seluruh Data Toko?',
    deleteModalDescPrefix: 'Anda akan menghapus permanen toko',
    deleteModalDescSuffix:
      'Semua data produk, harga, stok, foto, video iklan, riwayat pencarian, penilaian, dan laporan toko ini akan terhapus selamanya.',
    btnDeleting: 'Menghapus...',
    btnConfirmDelete: 'Ya, Hapus Permanen',

    apkModalTitle: 'Pengaturan Update APK (Firebase)',
    apkModalSub: (ver, code) =>
      `Dokumen global app_config/version_info · Versi build saat ini: v${ver} (#${code})`,
    apkModalLoading: 'Memuat konfigurasi versi dari Firebase...',
    apkLatestVerLabel: 'latest_version (cth: 1.0.1)',
    apkVerCodeLabel: 'version_code (integer, cth: 2)',
    apkUrlLabel: 'apk_download_url (Link langsung .apk, cth: GitHub Releases)',
    apkNotesLabel: 'release_notes (Catatan pembaruan)',
    apkNotesPlaceholder: '- Perbaikan sinkronisasi real-time\n- Peningkatan stabilitas printer Bluetooth',
    apkForceLabel: 'force_update (Update Wajib)',
    apkForceDesc:
      'Jika dicentang, tombol "Nanti" disembunyikan dan pengguna wajib mengunduh versi terbaru untuk melanjutkan.',
    btnSaveFirestore: 'Simpan ke Firestore',

    pricingModalTitle: 'Kustomisasi Harga & Diskon Paket',
    pricingModalSub:
      'Edit nama paket, harga normal, dan diskon per paket. Perubahan langsung memperbarui form pendaftaran toko & menu iklan secara real-time.',
    pricingSection1: '1. Paket Toko Terdaftar',
    pricingSection1Sub: 'Atur masing-masing paket langganan pendaftaran toko.',
    pricingSection2: '2. Paket Iklan Berbayar',
    pricingSection2Sub: 'Atur masing-masing paket penayangan iklan brand.',
    pricingPkgNameLabel: 'Nama Paket',
    pricingBasePriceLabel: 'Harga Normal (Rp)',
    pricingDiscountToggleLabel: 'Diskon Paket',
    pricingDiscountActive: 'Diskon Aktif',
    pricingDiscountInactive: 'Nonaktif',
    pricingDiscountTypeLabel: 'Jenis Diskon',
    pricingDiscountValLabel: 'Besaran Diskon',
    pricingFinalPricePreview: 'Harga Akhir Tampil ke Pengguna',
    pricingSaveAmount: (amt) => `Hemat ${amt}`,
    pricingNoDiscountApplied: 'Tanpa potongan diskon',
    pricingResetDefaultBtn: 'Reset Default',
    pricingErrEmptyName: 'Semua nama paket wajib diisi (minimal 1 karakter).',
    pricingStoreDiscLabel: 'Diskon Promo Paket Toko',
    pricingStoreDiscValLabel: 'Nilai Diskon Paket Toko',
    pricingAdDiscLabel: 'Diskon Promo Paket Iklan',
    pricingAdDiscValLabel: 'Nilai Diskon Paket Iklan',
    discNone: 'Tanpa Diskon',
    discPercent: 'Persen (%)',
    discNominal: 'Nominal Potongan (Rp)',
    btnSavePricing: 'Simpan Perubahan',

    resetSalesModalTitle: (name) => `Ganti Password Sales · ${name}`,
    resetSalesUidPrefix: 'User ID Sales:',
    resetSalesNewPassLabel: 'Password Baru Sales *',
    btnSavePassword: 'Simpan Password',

    approveModalTitle: (name) => `Accept & Aktifkan Toko · ${name}`,
    approveSubPlanLabel: 'Paket Langganan Toko',
    approveAdModeLabel: 'Mode Iklan Berbayar',
    approveAdStoreOpt: 'Iklan Toko (Kelola Sendiri)',
    approveAdDevOpt: 'Iklan Pengembang',
    approveAdNoneOpt: 'Tanpa Paket Iklan',
    approveAdDurLabel: 'Durasi Paket Iklan Toko',
    approveExtraDiscLabel: 'Tambahan Diskon',
    approveDiscValLabel: 'Nilai Diskon',
    approvePayNoteLabel: 'Catatan Pembayaran',
    approveTotalLabel: 'Total Akhir Disetujui',
    approvingStoreBtn: 'Mengaktifkan Toko...',
    btnConfirmAccept: 'Konfirmasi Accept & Aktifkan',

    rejectModalTitle: (name) => `Tolak Pengajuan · ${name}`,
    rejectReasonInputLabel: 'Alasan Penolakan (Ditampilkan ke Sales)',
    rejectReasonPlaceholder:
      'Contoh: Bukti pembayaran belum sesuai atau User ID perlu diperbaiki.',
    btnProcessing: 'Memproses...',
    btnConfirmReject: 'Tolak Pengajuan',
  },
  zh: {
    tabs: {
      pelanggan: '客户门店',
      antrean: '审核队列',
      sales: '销售账号',
      berlangganan: '已订阅门店',
      berhenti: '已停用门店',
      iklan: '付费广告',
      hapus: '删除客户',
    },
    adStatusStoreActive: (planLabel, dateStr) => `门店广告 (${planLabel}) 至 ${dateStr}`,
    adStatusStoreExpired: '门店广告套餐已到期',
    adStatusDevActive: '开发者广告已启用',
    adStatusUnset: '尚未设置',
    errFirestorePermission: (path) =>
      `Firestore 访问被拒绝${path ? ` (${path})` : ''}。请确认 Firebase 规则已生效后重试。`,
    errLoadVersion: '无法从 Firebase 加载版本设置。',
    okSaveApkVersion: (ver, code) =>
      `APK 更新设置 v${ver} (Build #${code}) 已成功保存至 Firebase Firestore。`,
    errSaveApkVersion: '保存 APK 更新设置失败。',
    actUpdateApk: (ver, code) => `更新 APK 配置 v${ver} (#${code})`,
    actOfflineLogin: '进入开发者后台（离线模式）',
    errSessionExpired: '开发者会话已过期，请重新登录。',
    errSyncDev: '同步开发者数据失败。',
    okAutoRestored: '已从本设备自动恢复并同步开发者门店与广告数据。',
    errLoadDev: '加载开发者数据失败。',
    actOpenedMenu: (label) => `打开菜单：${label}`,
    errEnterDevPass: '请输入开发者密码。',
    errWrongDevPass: '开发者密码错误。',
    errLoginFailed: '登录失败。',
    okBackupExported: '已从本设备下载完整开发者数据备份文件。',
    errBackupExport: '生成开发者备份文件失败。',
    okBackupRestored: (storesCount, mediaCount) =>
      `已成功恢复 ${storesCount} 条门店数据与 ${mediaCount} 个广告媒体到本设备。`,
    errBackupRestore: '恢复开发者备份文件失败。',
    errRegStore: '注册门店失败。',
    okStoreRegistered: (name, total) =>
      `门店“${name}”注册成功并已立即激活（总计：${total}）。`,
    actRegisteredStore: (name, userId) => `注册新门店“${name}” (${userId})`,
    okPricingSaved: '门店套餐、广告套餐及折扣设置已保存并立即同步至销售端。',
    actPricingUpdated: '更新门店套餐、广告套餐价格与折扣',
    errPricingSave: '保存价格设置失败。',
    okSalesCreated: (name, userId, region) =>
      `销售账号“${name}” (${userId})（负责区域：${region}）已成功创建。`,
    actSalesCreated: (name, userId) => `创建销售账号“${name}” (${userId})`,
    errSalesCreate: '创建销售账号失败。',
    okSalesEnabled: (name) => `销售账号“${name}”已重新启用。`,
    okSalesDisabled: (name) => `销售账号“${name}”已停用。`,
    actSalesToggled: (enabled, name) => `${enabled ? '启用' : '停用'}销售账号“${name}”`,
    errSalesStatus: '更改销售账号状态失败。',
    okSalesPassUpdated: (name, userId) => `销售“${name}” (${userId}) 的登录密码已更新。`,
    actSalesPassUpdated: (name) => `修改销售账号“${name}”的密码`,
    errSalesPassSave: '修改销售密码失败。',
    reviewedByLabel: '开发者',
    okReqApproved: (storeName, salesName, storeId) =>
      `由销售 ${salesName} 提交的门店“${storeName}”已批准并激活（Store ID #${storeId}）。店主与员工现在可直接登录。`,
    actReqApproved: (storeName, salesName, storeId) =>
      `批准门店注册“${storeName}” (销售: ${salesName}) -> Store ID #${storeId}`,
    errReqApprove: '批准门店申请失败。',
    defaultRejectReason: '申请资料暂不符合要求。',
    okReqRejected: (storeName) => `门店申请“${storeName}”已标记为驳回。`,
    actReqRejected: (storeName, salesName) => `驳回门店申请“${storeName}” (${salesName})`,
    errReqReject: '驳回门店申请失败。',
    errAdActivate: '激活广告套餐失败。',
    okAdStoreActive: (planLabel, storeName) =>
      `“${storeName}”的门店广告套餐 (${planLabel}) 已激活！付费广告菜单（10个视频 + 10张横幅）已自动出现在该店员工端。`,
    actAdStoreActive: (planLabel, storeName) =>
      `为“${storeName}”激活门店广告套餐 (${planLabel})`,
    okAdDevActiveStay: (storeName) => `门店“${storeName}”已激活，开发者广告已自动启用。`,
    okAdDevActiveGo: (storeName) =>
      `已为“${storeName}”启用开发者广告模式，请在下方上传最多 10 个视频和 10 张横幅图片。`,
    actAdDevActive: (storeName) => `为“${storeName}”启用开发者广告`,
    errAdConfig: '配置付费广告失败。',
    errRenewRequired: '门店名称与员工账号 ID 为必填项。',
    errRenewStaffPassMin: '新员工密码至少需要 4 个字符。',
    errRenewOwnerPassMin: '新店主密码至少需要 4 个字符。',
    errRenewSameUid: '员工账号 ID 与店主账号 ID 不能相同。',
    errRenewFailed: '续费订阅失败。',
    okRenewed: (storeName) =>
      `“${storeName}”续费成功！请在下方选择付费广告模式或跳过。`,
    actRenewed: (storeName) => `续费门店订阅“${storeName}”`,
    errRenewShort: '续费订阅失败。',
    errEditStore: '更新门店失败。',
    okEditStore: (storeName) => `门店“${storeName}”资料已更新。`,
    actEditStore: (storeName) => `更新门店“${storeName}”资料`,
    errEditStoreData: '更新门店资料失败。',
    errToggleStore: '更改门店状态失败。',
    okStoreEnabled: (storeName) => `门店“${storeName}”已重新启用。`,
    okStoreDisabled: (storeName) => `门店“${storeName}”已停用（重新启用前无法访问）。`,
    actStoreEnabled: (storeName) => `重新启用门店“${storeName}”`,
    actStoreDisabled: (storeName) => `暂时停用门店“${storeName}”`,
    errStopSub: '停止订阅套餐失败。',
    okSubStopped: (storeName) => `“${storeName}”套餐已停止，并移至“已停用门店”列表。`,
    actSubStopped: (storeName) => `停止门店订阅套餐“${storeName}”`,
    errStopSubShort: '停止订阅失败。',
    errDeleteStore: '删除门店失败。',
    okStoreDeleted: (storeName) => `“${storeName}”的所有数据已从存储中永久删除。`,
    actStoreDeleted: (storeName) => `永久删除门店数据“${storeName}”`,
    errDeletePermanent: '永久删除失败。',
    actDevAdsUpdated: '更新开发者广告媒体',

    paidAdsMenuFor: (name) => `“${name}”的付费广告配置`,
    paidAdsMenuDesc: '选择将在首页顶部与底部展示的视频广告模式（替代默认婴儿插图）：',
    storeAdTitle: '门店自营广告',
    storeAdDesc:
      '选择门店广告套餐（3、6 或 12 个月）。启用后，门店员工后台将自动出现付费广告管理（10个视频 + 10张横幅）。',
    storeAdBtn: '选择门店广告套餐 →',
    devAdTitle: '开发者广告',
    devAdDesc: '由开发者直接管理最多 10 个视频（最长 3 分钟）与 10 张横幅图片，在门店首页展示。',
    devAdBtn: '打开开发者广告上传 →',
    skipAdNote: '若跳过此步骤，系统将自动为该门店启用开发者广告。',
    activatingBtn: '启用中...',
    skipAdBtn: '跳过（不开通广告套餐）',
    storeAdPlanPrefix: '门店广告',
    storeAdPlanSub: (m) => `在门店员工端开通 10 个视频广告位 (${m})`,
    backToAdChoice: '← 返回广告模式选择',

    backToHome: '返回首页',
    gateTitle: '开发者入口',
    gateSubtitle:
      '仅限应用所有者访问，用于注册客户门店、设置订阅套餐与付费广告，以及管理全部门店权限。',
    gatePassLabel: '开发者密码',
    gatePassPlaceholder: '请输入开发者密码...',
    verifying: '正在验证...',
    openDevPanelBtn: '进入开发者管理台',

    panelTitle: '开发者与应用所有者管理台',
    panelSubtitle: '集中管理客户门店库、销售提交队列、套餐价格、广告与团队账号。',
    btnPricingTitle: '设置门店套餐、广告套餐价格及折扣优惠',
    btnPricingLabel: '价格与折扣',
    btnApkTitle: '在 Firebase Firestore (app_config/version_info) 设置最新 APK 版本',
    btnApkLabel: 'APK 更新',
    btnBackupTitle: '将完整开发者数据备份导出为文件',
    btnBackupLabel: '备份数据',
    btnRestoreLabel: '恢复备份',
    btnHomeLabel: '首页',
    btnLogoutDev: '退出开发者',
    deviceSyncTitle: '开发者数据已自动保存在当前设备',
    offlineBadge: '离线模式',
    lastActivityLabel: '最近操作：',

    tabPelangganTitle: '客户门店数据库',
    tabPelangganSub: '每家门店均拥有独立的门店名称、员工账号及完全隔离的数据存储。',
    registerStoreBtn: '注册门店',
    thStoreName: '门店名称',
    thStaffOwnerId: '员工与店主账号 ID',
    thProducts: '商品数',
    thSubStatus: '订阅状态',
    thAdStatus: '广告状态',
    thExpires: '到期时间',
    thSettings: '管理操作',
    loadingStores: '正在加载门店数据...',
    noStoresYet: '暂无已注册门店，点击“注册门店”开始添加。',
    staffPrefix: '员工：',
    ownerPrefix: '店主：',
    statusSubActive: '正常订阅中',
    statusDisabled: '已停用',
    statusSubExpired: '套餐已到期',
    btnEdit: '编辑',
    btnDisable: '停用',
    btnEnable: '启用',

    tabAntreanTitle: '销售提交的门店审核队列',
    tabAntreanSub:
      '销售提交的注册申请默认处于未激活状态。点击“Accept”即可批准并激活门店账号入库。',
    filterPending: (n) => `待审核 (${n})`,
    filterApproved: (n) => `已激活 (${n})`,
    filterRejected: (n) => `已驳回 (${n})`,
    filterAll: (n) => `全部 (${n})`,
    emptyPendingReqs: '暂无待审核的新门店申请。',
    emptyFilterReqs: '该分类下暂无门店申请记录。',
    badgePending: '等待审核',
    badgeApproved: (id) => `已批准激活${id ? ` (#${id})` : ''}`,
    badgeRejected: '已驳回',
    submittedAt: (dt) => `提交时间：${dt}`,
    storeCredsTitle: '门店账号信息',
    staffUidLabel: '员工账号 ID：',
    ownerUidLabel: '店主账号 ID：',
    pkgCostTitle: '套餐与费用',
    storePkgLabel: '门店：',
    adPkgLabel: '广告：',
    adNoneLabel: '无广告',
    extraDiscountLabel: '额外折扣：',
    finalTotalLabel: '最终总额：',
    paymentNoteTitle: '付款备注：',
    paymentProofTitle: '点击查看大图付款凭证',
    paymentProofAlt: '付款凭证',
    rejectionReasonLabel: '驳回原因：',
    btnReject: '驳回',
    btnAcceptActivate: 'Accept 并激活',

    tabSalesTitle: '销售账号管理',
    tabSalesSub:
      '创建并管理销售团队登录账号与密码。销售仅可提交新门店注册并查看自己的提交进度。',
    btnCloseSalesForm: '收起销售表单',
    btnNewSalesAccount: '新建销售账号',
    formCreateSalesTitle: '新建销售账号',
    salesUidInputLabel: '销售账号 ID / 用户名 *',
    salesUidPlaceholder: '例如：sales_andi',
    salesPassInputLabel: '销售密码 *',
    salesPassPlaceholder: '至少 4 位字符',
    salesNameInputLabel: '销售姓名 *',
    salesNamePlaceholder: '例如：张明',
    salesRegionInputLabel: '负责区域 / 城市 *',
    salesRegionPlaceholder: '例如：华南区 / 雅加达南部',
    btnCancel: '取消',
    btnSaving: '保存中...',
    btnSaveSales: '保存销售账号',
    thSalesName: '销售姓名',
    thUserId: '账号 ID',
    thSalesRegion: '负责区域',
    thActiveStores: '已激活门店',
    thPendingCount: '待审核',
    thStatus: '状态',
    emptySalesAccounts: '暂无销售账号，点击“新建销售账号”添加。',
    badgeSalesActive: '正常',
    badgeSalesInactive: '已停用',
    btnChangePassword: '修改密码',

    tabBerlanggananTitle: '当前订阅中门店',
    tabBerlanggananSub:
      '显示套餐有效中的门店。若到期或被停用，门店将自动移至“已停用门店”。',
    emptyActiveSubscribers: '暂无正常订阅中的门店。',
    cardPackageLabel: '套餐：',
    cardActiveStatus: '有效',
    cardValidUntil: '有效期至：',
    cardPaidAdsLabel: '付费广告：',
    cardSavedProducts: '已保存商品数据：',
    productsUnit: (n) => `${n} 件商品`,
    btnEditNamePass: '修改名称 / 密码',
    btnManagePaidAds: '设置付费广告',
    btnStopPackage: '停止套餐',

    tabBerhentiTitle: '已停用 / 到期门店',
    tabBerhentiSub:
      '套餐到期或被停用的门店会自动出现在此处，所有商品和库存数据完整保留。点击门店即可立即续费。',
    renewTitleForm: (name) => `续费订阅 · ${name}`,
    renewTitlePlan: '选择续费订阅套餐',
    renewTitleAdsPrompt: '付费广告设置',
    renewTitleAdsPlan: '选择门店广告套餐',
    renewSubtitle: (count) =>
      `已自动填入原门店资料，原有 ${count} 件商品与员工数据保持完整。`,
    renewStoreNameLabel: '门店名称 *',
    renewStaffUidLabel: '员工端账号 ID *',
    renewStaffPassLabel: '新员工密码（可选）',
    keepOldPassPlaceholder: '留空则沿用原密码',
    renewOwnerUidLabel: '店主端账号 ID',
    ownerPlaceholder: '例如：owner_toko',
    renewOwnerPassLabel: '新店主密码（可选）',
    btnProceedRenew: '继续选择套餐',
    renewPlanActivateNote: (m) => `重新激活账号 ${m}`,
    backToStoreData: '← 返回门店资料',
    emptyStoppedSubscribers: '当前没有已停用或到期的门店。',
    stoppedCardDisabled: '账号已停用',
    stoppedCardExpired: '套餐已到期',
    stoppedSavedData: (n) => `完整保留数据：${n} 件商品`,
    clickToRenew: '点击立即续费订阅 →',

    devAdsManagerTitle: '开发者广告（10 个最长 3 分钟视频 & 10 张横幅图片）',
    devAdsManagerSubtitle:
      '16:9 自动有声视频展示于首页顶部和底部，横幅图片展示于采用开发者广告模式门店的首页最底部。',
    perStoreAdTitle: '逐店设置：门店广告 vs 开发者广告',
    perStoreAdSub:
      '开通门店广告套餐（3/6/12 个月）后员工端可自行上传管理，或直接分配开发者广告。',
    perStoreAdRowMeta: '广告状态：',
    btnChooseAdPackage: '选择广告套餐',

    tabHapusTitle: '永久删除客户门店',
    tabHapusSub:
      '按门店名称或账号 ID 搜索已注册门店。永久删除将彻底清空该门店的所有商品、库存、图片、视频及经营报表。',
    searchStorePlaceholder: '搜索门店名称或账号 ID...',
    emptyDeleteSearch: '未找到匹配的已注册门店。',
    savedProductsCount: (n) => `已存 ${n} 件商品`,
    btnDeletePermanent: '永久删除',

    adModalTitle: (name) => `付费广告 · ${name}`,
    adModalSub: '选择门店自营广告套餐或切换为开发者广告。',
    adModalSection1: '1. 门店广告套餐（在员工端解锁）',
    adModalActiveMonths: (m) => `有效期 ${m}`,
    adModalSection2: '2. 开发者广告模式',
    adModalSection2Sub: '展示由开发者统一上传的 10 个推广视频与横幅。',
    adModalUseDevAds: '使用开发者广告',

    editModalTitle: (name) => `修改门店资料 · ${name}`,
    editNewStaffPassLabel: '设置新员工密码（可选）',
    keepPassPlaceholder: '不修改密码请留空',
    ownerMenuAccessTitle: '店主端权限设置',
    editNewOwnerPassLabel: '设置新店主密码（可选）',
    btnSaveChanges: '保存更改',

    deleteModalTitle: '确认永久删除该门店全部数据？',
    deleteModalDescPrefix: '您即将永久删除门店',
    deleteModalDescSuffix:
      '该门店的所有商品、价格、库存、图片、视频广告、搜索记录、评价和报表将被永久删除且无法恢复。',
    btnDeleting: '删除中...',
    btnConfirmDelete: '确认永久删除',

    apkModalTitle: 'APK 应用更新设置 (Firebase)',
    apkModalSub: (ver, code) =>
      `全局文档 app_config/version_info · 当前构建版本：v${ver} (#${code})`,
    apkModalLoading: '正在从 Firebase 加载版本配置...',
    apkLatestVerLabel: 'latest_version（例如：1.0.1）',
    apkVerCodeLabel: 'version_code（整数，例如：2）',
    apkUrlLabel: 'apk_download_url（.apk 直链，例如 GitHub Releases）',
    apkNotesLabel: 'release_notes（更新日志）',
    apkNotesPlaceholder: '- 优化实时云同步\n- 提升蓝牙打印机稳定性',
    apkForceLabel: 'force_update（强制更新）',
    apkForceDesc: '勾选后将隐藏“稍后提醒”按钮，用户必须下载新版才可继续使用。',
    btnSaveFirestore: '保存至 Firestore',

    pricingModalTitle: '自定义套餐价格与折扣',
    pricingModalSub: '可分别修改每个套餐的名称、原价和折扣，保存后实时同步至门店注册与付费广告页面。',
    pricingSection1: '1. 注册门店套餐',
    pricingSection1Sub: '单独设置每个门店订阅套餐的名称、价格与折扣。',
    pricingSection2: '2. 付费广告套餐',
    pricingSection2Sub: '单独设置每个品牌广告投放套餐的名称、价格与折扣。',
    pricingPkgNameLabel: '套餐名称',
    pricingBasePriceLabel: '原价 (Rp)',
    pricingDiscountToggleLabel: '套餐折扣',
    pricingDiscountActive: '已开启',
    pricingDiscountInactive: '已关闭',
    pricingDiscountTypeLabel: '折扣类型',
    pricingDiscountValLabel: '折扣数值',
    pricingFinalPricePreview: '用户端最终展示价格',
    pricingSaveAmount: (amt) => `立省 ${amt}`,
    pricingNoDiscountApplied: '当前无折扣',
    pricingResetDefaultBtn: '恢复默认',
    pricingErrEmptyName: '所有套餐名称均不能为空。',
    pricingStoreDiscLabel: '门店套餐促销折扣',
    pricingStoreDiscValLabel: '门店套餐折扣值',
    pricingAdDiscLabel: '广告套餐促销折扣',
    pricingAdDiscValLabel: '广告套餐折扣值',
    discNone: '无折扣',
    discPercent: '百分比 (%)',
    discNominal: '固定减免 (Rp)',
    btnSavePricing: '保存更改',

    resetSalesModalTitle: (name) => `修改销售密码 · ${name}`,
    resetSalesUidPrefix: '销售账号 ID：',
    resetSalesNewPassLabel: '新销售密码 *',
    btnSavePassword: '保存密码',

    approveModalTitle: (name) => `批准并激活门店 · ${name}`,
    approveSubPlanLabel: '门店订阅套餐',
    approveAdModeLabel: '付费广告模式',
    approveAdStoreOpt: '门店自营广告（自行管理）',
    approveAdDevOpt: '开发者广告',
    approveAdNoneOpt: '不开通广告套餐',
    approveAdDurLabel: '门店广告套餐时长',
    approveExtraDiscLabel: '额外折扣',
    approveDiscValLabel: '折扣数值',
    approvePayNoteLabel: '付款备注',
    approveTotalLabel: '批准后实付总额',
    approvingStoreBtn: '正在激活门店...',
    btnConfirmAccept: '确认 Accept 并激活',

    rejectModalTitle: (name) => `驳回申请 · ${name}`,
    rejectReasonInputLabel: '驳回原因（将展示给销售人员）',
    rejectReasonPlaceholder: '例如：付款凭证不符，或账号 ID 需要修改。',
    btnProcessing: '处理中...',
    btnConfirmReject: '确认驳回',
  },
  en: {
    tabs: {
      pelanggan: 'Clients',
      antrean: 'Approval Queue',
      sales: 'Sales Accounts',
      berlangganan: 'Subscribed Stores',
      berhenti: 'Stopped Stores',
      iklan: 'Paid Ads',
      hapus: 'Delete Store',
    },
    adStatusStoreActive: (planLabel, dateStr) => `Store Ads (${planLabel}) until ${dateStr}`,
    adStatusStoreExpired: 'Store Ad Package Expired',
    adStatusDevActive: 'Developer Ads Active',
    adStatusUnset: 'Not Configured',
    errFirestorePermission: (path) =>
      `Firestore permission denied${path ? ` (${path})` : ''}. Verify Firebase rules are deployed and try again.`,
    errLoadVersion: 'Failed to load version settings from Firebase.',
    okSaveApkVersion: (ver, code) =>
      `APK update settings v${ver} (Build #${code}) saved to Firebase Firestore.`,
    errSaveApkVersion: 'Failed to save APK update settings.',
    actUpdateApk: (ver, code) => `Updated APK config v${ver} (#${code})`,
    actOfflineLogin: 'Entered Developer panel (Offline Mode)',
    errSessionExpired: 'Developer session expired. Please sign in again.',
    errSyncDev: 'Failed to sync developer data.',
    okAutoRestored:
      'Developer stores and ad media were automatically restored and synced from this device.',
    errLoadDev: 'Failed to load developer data.',
    actOpenedMenu: (label) => `Opened ${label} tab`,
    errEnterDevPass: 'Enter the developer password.',
    errWrongDevPass: 'Incorrect developer password.',
    errLoginFailed: 'Sign in failed.',
    okBackupExported: 'Full Developer backup file downloaded from this device.',
    errBackupExport: 'Failed to create Developer backup file.',
    okBackupRestored: (storesCount, mediaCount) =>
      `Successfully restored ${storesCount} stores and ${mediaCount} ad media files to this device.`,
    errBackupRestore: 'Failed to restore Developer backup file.',
    errRegStore: 'Failed to register store.',
    okStoreRegistered: (name, total) =>
      `Store "${name}" registered and activated immediately (Total: ${total}).`,
    actRegisteredStore: (name, userId) => `Registered new store "${name}" (${userId})`,
    okPricingSaved:
      'Store Plan, Paid Ad Plan, and Discount promo settings saved and synced to Sales.',
    actPricingUpdated: 'Updated store plans, ad plans & discount pricing',
    errPricingSave: 'Failed to save pricing settings.',
    okSalesCreated: (name, userId, region) =>
      `Sales account "${name}" (${userId}) for region ${region} created successfully.`,
    actSalesCreated: (name, userId) => `Created Sales account "${name}" (${userId})`,
    errSalesCreate: 'Failed to create Sales account.',
    okSalesEnabled: (name) => `Sales account "${name}" re-activated.`,
    okSalesDisabled: (name) => `Sales account "${name}" deactivated.`,
    actSalesToggled: (enabled, name) =>
      `${enabled ? 'Activated' : 'Deactivated'} Sales account "${name}"`,
    errSalesStatus: 'Failed to update Sales account status.',
    okSalesPassUpdated: (name, userId) =>
      `Login password for Sales "${name}" (${userId}) updated.`,
    actSalesPassUpdated: (name) => `Changed password for Sales "${name}"`,
    errSalesPassSave: 'Failed to update Sales password.',
    reviewedByLabel: 'Developer',
    okReqApproved: (storeName, salesName, storeId) =>
      `Store request "${storeName}" from Sales ${salesName} APPROVED & ACTIVATED (Store ID #${storeId}). Owner & Staff can now sign in.`,
    actReqApproved: (storeName, salesName, storeId) =>
      `Approved store registration "${storeName}" (Sales: ${salesName}) -> Store ID #${storeId}`,
    errReqApprove: 'Failed to approve store request.',
    defaultRejectReason: 'Submission details do not meet requirements yet.',
    okReqRejected: (storeName) => `Store request "${storeName}" marked as Rejected.`,
    actReqRejected: (storeName, salesName) =>
      `Rejected store request "${storeName}" (${salesName})`,
    errReqReject: 'Failed to reject store request.',
    errAdActivate: 'Failed to activate ad package.',
    okAdStoreActive: (planLabel, storeName) =>
      `Store Ad package (${planLabel}) for "${storeName}" is now active! Paid Ads menu (10 Videos + 10 Banner Images) is unlocked in their Staff Portal.`,
    actAdStoreActive: (planLabel, storeName) =>
      `Activated Store Ad package (${planLabel}) for "${storeName}"`,
    okAdDevActiveStay: (storeName) =>
      `Store "${storeName}" is active and Developer Ads mode was automatically enabled.`,
    okAdDevActiveGo: (storeName) =>
      `Developer Ads mode enabled for "${storeName}". Upload up to 10 videos & 10 banner images below.`,
    actAdDevActive: (storeName) => `Enabled Developer Ads for "${storeName}"`,
    errAdConfig: 'Failed to configure paid ads.',
    errRenewRequired: 'Store name and Staff User ID are required.',
    errRenewStaffPassMin: 'New staff password must be at least 4 characters.',
    errRenewOwnerPassMin: 'New Owner password must be at least 4 characters.',
    errRenewSameUid: 'Staff User ID and Owner User ID must be different.',
    errRenewFailed: 'Failed to renew subscription.',
    okRenewed: (storeName) =>
      `Subscription for "${storeName}" renewed! Choose a Paid Ads option below or skip.`,
    actRenewed: (storeName) => `Renewed subscription for "${storeName}"`,
    errRenewShort: 'Failed to renew subscription.',
    errEditStore: 'Failed to update store.',
    okEditStore: (storeName) => `Store "${storeName}" details updated.`,
    actEditStore: (storeName) => `Updated store details "${storeName}"`,
    errEditStoreData: 'Failed to update store data.',
    errToggleStore: 'Failed to change store status.',
    okStoreEnabled: (storeName) => `Store "${storeName}" re-activated.`,
    okStoreDisabled: (storeName) =>
      `Store "${storeName}" deactivated (inaccessible until re-activated).`,
    actStoreEnabled: (storeName) => `Re-activated store "${storeName}"`,
    actStoreDisabled: (storeName) => `Temporarily deactivated store "${storeName}"`,
    errStopSub: 'Failed to stop subscription package.',
    okSubStopped: (storeName) =>
      `"${storeName}" subscription stopped and moved to Stopped Stores.`,
    actSubStopped: (storeName) => `Stopped subscription for "${storeName}"`,
    errStopSubShort: 'Failed to stop subscription.',
    errDeleteStore: 'Failed to delete store.',
    okStoreDeleted: (storeName) =>
      `All data for "${storeName}" has been permanently deleted from storage.`,
    actStoreDeleted: (storeName) => `Permanently deleted store "${storeName}"`,
    errDeletePermanent: 'Failed to permanently delete.',
    actDevAdsUpdated: 'Updated Developer Ads media',

    paidAdsMenuFor: (name) => `Paid Ads Menu for “${name}”`,
    paidAdsMenuDesc:
      'Choose the video ad mode displayed at the top & bottom of the home screen (replacing baby illustrations):',
    storeAdTitle: 'Store Ads',
    storeAdDesc:
      'Pick a store ad package (3, 6, or 12 months). Once enabled, the Paid Ads tab (10 videos + 10 banners) automatically unlocks in the Store Staff Portal.',
    storeAdBtn: 'Choose Store Ad Package →',
    devAdTitle: 'Developer Ads',
    devAdDesc:
      'Developer directly manages up to 10 videos (max 3 min) & 10 banner images shown on the store home screen.',
    devAdBtn: 'Open Developer Ads Upload →',
    skipAdNote: 'If skipped, Developer Ads mode is automatically enabled for this store.',
    activatingBtn: 'Activating...',
    skipAdBtn: 'Skip (No Ad Package)',
    storeAdPlanPrefix: 'Store Ads',
    storeAdPlanSub: (m) => `Unlock 10-video ad slots in Staff Portal (${m})`,
    backToAdChoice: '← Back to Store / Developer Ad Choice',

    backToHome: 'Back to Home',
    gateTitle: 'Developer Access',
    gateSubtitle:
      'Restricted to the Application Owner to register client stores, manage subscription plans, paid ads, and store access.',
    gatePassLabel: 'Developer Password',
    gatePassPlaceholder: 'Enter developer password...',
    verifying: 'Verifying...',
    openDevPanelBtn: 'Open Developer Panel',

    panelTitle: 'Developer & App Owner Panel',
    panelSubtitle:
      'Manage client store databases, Sales approval queue, plan pricing, ads, and accounts.',
    btnPricingTitle: 'Configure Store Plan, Paid Ad Plan prices, and promo discounts',
    btnPricingLabel: 'Pricing & Discounts',
    btnApkTitle: 'Set latest APK version in Firebase Firestore (app_config/version_info)',
    btnApkLabel: 'APK Update',
    btnBackupTitle: 'Save a full backup file of Developer data',
    btnBackupLabel: 'Backup Data',
    btnRestoreLabel: 'Restore Backup',
    btnHomeLabel: 'Home',
    btnLogoutDev: 'Sign Out Developer',
    deviceSyncTitle: 'Developer Data Automatically Saved on This Device',
    offlineBadge: 'Offline Mode',
    lastActivityLabel: 'Last Activity:',

    tabPelangganTitle: 'Client Store Database',
    tabPelangganSub:
      'Every store has its own store name, staff User ID, and completely isolated data storage.',
    registerStoreBtn: 'Register Store',
    thStoreName: 'Store Name',
    thStaffOwnerId: 'Staff & Owner User ID',
    thProducts: 'Products',
    thSubStatus: 'Subscription Status',
    thAdStatus: 'Ad Status',
    thExpires: 'Expires',
    thSettings: 'Settings',
    loadingStores: 'Loading store data...',
    noStoresYet: 'No stores registered yet. Click “Register Store” to get started.',
    staffPrefix: 'Staff:',
    ownerPrefix: 'Owner:',
    statusSubActive: 'Active Subscription',
    statusDisabled: 'Deactivated',
    statusSubExpired: 'Plan Expired',
    btnEdit: 'Edit',
    btnDisable: 'Deactivate',
    btnEnable: 'Activate',

    tabAntreanTitle: 'Sales Store Approval Queue',
    tabAntreanSub:
      'Every store submitted by Sales enters this queue as inactive. Click Accept to activate the store into the database.',
    filterPending: (n) => `Pending (${n})`,
    filterApproved: (n) => `Active (${n})`,
    filterRejected: (n) => `Rejected (${n})`,
    filterAll: (n) => `All (${n})`,
    emptyPendingReqs: 'No new store submissions awaiting approval.',
    emptyFilterReqs: 'No store submissions found in this category.',
    badgePending: 'Pending Approval',
    badgeApproved: (id) => `Active / Approved${id ? ` (#${id})` : ''}`,
    badgeRejected: 'Rejected',
    submittedAt: (dt) => `Submitted on ${dt}`,
    storeCredsTitle: 'Store Credentials',
    staffUidLabel: 'Staff User ID:',
    ownerUidLabel: 'Owner User ID:',
    pkgCostTitle: 'Packages & Pricing',
    storePkgLabel: 'Store:',
    adPkgLabel: 'Ads:',
    adNoneLabel: 'No Ads',
    extraDiscountLabel: 'Extra Discount:',
    finalTotalLabel: 'Final Total:',
    paymentNoteTitle: 'Payment Note:',
    paymentProofTitle: 'Click to enlarge payment proof',
    paymentProofAlt: 'Payment proof',
    rejectionReasonLabel: 'Rejection Reason:',
    btnReject: 'Reject',
    btnAcceptActivate: 'Accept & Activate',

    tabSalesTitle: 'Sales Account Management',
    tabSalesSub:
      'Create and manage Sales team User IDs & Passwords. Sales can only submit new store registrations and track their own submissions.',
    btnCloseSalesForm: 'Close Sales Form',
    btnNewSalesAccount: 'Create New Sales Account',
    formCreateSalesTitle: 'Create New Sales Account',
    salesUidInputLabel: 'Sales User ID / Username *',
    salesUidPlaceholder: 'e.g. sales_andi',
    salesPassInputLabel: 'Sales Password *',
    salesPassPlaceholder: 'Minimum 4 characters',
    salesNameInputLabel: 'Sales Full Name *',
    salesNamePlaceholder: 'e.g. Andi Pratama',
    salesRegionInputLabel: 'Assigned Region / Area *',
    salesRegionPlaceholder: 'e.g. South Jakarta',
    btnCancel: 'Cancel',
    btnSaving: 'Saving...',
    btnSaveSales: 'Save Sales Account',
    thSalesName: 'Sales Name',
    thUserId: 'User ID',
    thSalesRegion: 'Region',
    thActiveStores: 'Active Stores',
    thPendingCount: 'Pending',
    thStatus: 'Status',
    emptySalesAccounts:
      'No Sales accounts registered yet. Click “Create New Sales Account” to add one.',
    badgeSalesActive: 'Active',
    badgeSalesInactive: 'Inactive',
    btnChangePassword: 'Change Password',

    tabBerlanggananTitle: 'Subscribed Stores',
    tabBerlanggananSub:
      'Stores with an active subscription. When expired or deactivated, they automatically move to Stopped Stores.',
    emptyActiveSubscribers: 'No actively subscribed stores yet.',
    cardPackageLabel: 'Plan:',
    cardActiveStatus: 'Active',
    cardValidUntil: 'Valid until:',
    cardPaidAdsLabel: 'Paid Ads:',
    cardSavedProducts: 'Saved Product Data:',
    productsUnit: (n) => `${n} products`,
    btnEditNamePass: 'Edit Name / Password',
    btnManagePaidAds: 'Configure Paid Ads',
    btnStopPackage: 'Stop Plan',

    tabBerhentiTitle: 'Stopped / Expired Stores',
    tabBerhentiSub:
      'Expired or deactivated stores appear here with all products and stock intact. Click a store card to renew immediately.',
    renewTitleForm: (name) => `Renew Subscription · ${name}`,
    renewTitlePlan: 'Select Renewal Subscription Plan',
    renewTitleAdsPrompt: 'Paid Ads Menu',
    renewTitleAdsPlan: 'Select Store Ad Package',
    renewSubtitle: (count) =>
      `Registration fields are pre-filled from previous data. All ${count} products and staff edits remain intact.`,
    renewStoreNameLabel: 'Store Name *',
    renewStaffUidLabel: 'Store Staff User ID *',
    renewStaffPassLabel: 'New Staff Password (Optional)',
    keepOldPassPlaceholder: 'Leave blank to keep existing password',
    renewOwnerUidLabel: 'Owner Menu User ID',
    ownerPlaceholder: 'e.g. owner_store',
    renewOwnerPassLabel: 'New Owner Password (Optional)',
    btnProceedRenew: 'Continue Renewal',
    renewPlanActivateNote: (m) => `Reactivate account for ${m}`,
    backToStoreData: '← Back to Store Details',
    emptyStoppedSubscribers: 'No stopped or expired stores at the moment.',
    stoppedCardDisabled: 'Account Deactivated',
    stoppedCardExpired: 'Plan Expired',
    stoppedSavedData: (n) => `Intact saved data: ${n} products`,
    clickToRenew: 'Click to Renew Subscription →',

    devAdsManagerTitle: 'Developer Ads (10 Videos Max 3 Min & 10 Banner Images)',
    devAdsManagerSubtitle:
      '16:9 auto-sound videos appear above and below the home hero, while banner images appear at the bottom of the home screen for Developer Ads stores.',
    perStoreAdTitle: 'Store Ads vs Developer Ads per Store',
    perStoreAdSub:
      'Enable a Store Ad package (3/6/12 months) so store staff manage their own Paid Ads tab, or assign Developer Ads.',
    perStoreAdRowMeta: 'Ad Status:',
    btnChooseAdPackage: 'Select Ad Package',

    tabHapusTitle: 'Delete Client (Registered Store)',
    tabHapusSub:
      'Search by store name or User ID. Permanent deletion removes all stored store data (products, stock, photos, ad videos, and reports).',
    searchStorePlaceholder: 'Search store name or User ID...',
    emptyDeleteSearch: 'No registered clients match your search.',
    savedProductsCount: (n) => `${n} saved products`,
    btnDeletePermanent: 'Delete Permanently',

    adModalTitle: (name) => `Paid Ads · ${name}`,
    adModalSub: 'Choose a Store Ad package or switch to Developer Ads.',
    adModalSection1: '1. Store Ad Package (Unlocks in Staff Menu)',
    adModalActiveMonths: (m) => `Active ${m}`,
    adModalSection2: '2. Developer Ads Mode',
    adModalSection2Sub: 'Displays up to 10 promo videos uploaded by the Developer.',
    adModalUseDevAds: 'Use Developer Ads',

    editModalTitle: (name) => `Edit Store · ${name}`,
    editNewStaffPassLabel: 'Set New Staff Password (Optional)',
    keepPassPlaceholder: 'Leave blank to keep unchanged',
    ownerMenuAccessTitle: 'Owner Menu Access',
    editNewOwnerPassLabel: 'Set New Owner Password (Optional)',
    btnSaveChanges: 'Save Changes',

    deleteModalTitle: 'Permanently Delete All Store Data?',
    deleteModalDescPrefix: 'You are about to permanently delete store',
    deleteModalDescSuffix:
      'All products, prices, stock, photos, ad videos, search logs, ratings, and reports for this store will be erased forever.',
    btnDeleting: 'Deleting...',
    btnConfirmDelete: 'Yes, Delete Permanently',

    apkModalTitle: 'APK Update Settings (Firebase)',
    apkModalSub: (ver, code) =>
      `Global document app_config/version_info · Current build: v${ver} (#${code})`,
    apkModalLoading: 'Loading version config from Firebase...',
    apkLatestVerLabel: 'latest_version (e.g. 1.0.1)',
    apkVerCodeLabel: 'version_code (integer, e.g. 2)',
    apkUrlLabel: 'apk_download_url (Direct .apk link, e.g. GitHub Releases)',
    apkNotesLabel: 'release_notes (Release notes)',
    apkNotesPlaceholder: '- Improved real-time sync\n- Enhanced Bluetooth printer stability',
    apkForceLabel: 'force_update (Mandatory Update)',
    apkForceDesc:
      'When checked, the "Later" button is hidden and users must download the latest version to continue.',
    btnSaveFirestore: 'Save to Firestore',

    pricingModalTitle: 'Customize Plan Pricing & Discounts',
    pricingModalSub:
      'Edit each package name, normal price, and discount. Saved changes sync in real time to store registration & paid ad pages.',
    pricingSection1: '1. Registered Store Packages',
    pricingSection1Sub: 'Customize each store subscription package individually.',
    pricingSection2: '2. Paid Advertising Packages',
    pricingSection2Sub: 'Customize each brand ad placement package individually.',
    pricingPkgNameLabel: 'Package Name',
    pricingBasePriceLabel: 'Normal Price (Rp)',
    pricingDiscountToggleLabel: 'Package Discount',
    pricingDiscountActive: 'Active',
    pricingDiscountInactive: 'Inactive',
    pricingDiscountTypeLabel: 'Discount Type',
    pricingDiscountValLabel: 'Discount Amount',
    pricingFinalPricePreview: 'Final Price Shown to Users',
    pricingSaveAmount: (amt) => `Save ${amt}`,
    pricingNoDiscountApplied: 'No discount applied',
    pricingResetDefaultBtn: 'Reset Default',
    pricingErrEmptyName: 'All package names are required.',
    pricingStoreDiscLabel: 'Store Plan Promo Discount',
    pricingStoreDiscValLabel: 'Store Plan Discount Value',
    pricingAdDiscLabel: 'Ad Package Promo Discount',
    pricingAdDiscValLabel: 'Ad Package Discount Value',
    discNone: 'No Discount',
    discPercent: 'Percentage (%)',
    discNominal: 'Fixed Amount Off (Rp)',
    btnSavePricing: 'Save Changes',

    resetSalesModalTitle: (name) => `Change Sales Password · ${name}`,
    resetSalesUidPrefix: 'Sales User ID:',
    resetSalesNewPassLabel: 'New Sales Password *',
    btnSavePassword: 'Save Password',

    approveModalTitle: (name) => `Accept & Activate Store · ${name}`,
    approveSubPlanLabel: 'Store Subscription Plan',
    approveAdModeLabel: 'Paid Ad Mode',
    approveAdStoreOpt: 'Store Ads (Self-Managed)',
    approveAdDevOpt: 'Developer Ads',
    approveAdNoneOpt: 'No Ad Package',
    approveAdDurLabel: 'Store Ad Duration',
    approveExtraDiscLabel: 'Extra Discount',
    approveDiscValLabel: 'Discount Value',
    approvePayNoteLabel: 'Payment Note',
    approveTotalLabel: 'Approved Final Total',
    approvingStoreBtn: 'Activating Store...',
    btnConfirmAccept: 'Confirm Accept & Activate',

    rejectModalTitle: (name) => `Reject Request · ${name}`,
    rejectReasonInputLabel: 'Rejection Reason (Shown to Sales)',
    rejectReasonPlaceholder:
      'e.g. Payment proof does not match or User ID needs correction.',
    btnProcessing: 'Processing...',
    btnConfirmReject: 'Reject Request',
  },
  pt: {
    tabs: {
      pelanggan: 'Clientes',
      antrean: 'Fila de Aprovação',
      sales: 'Contas Comerciais',
      berlangganan: 'Lojas Ativas',
      berhenti: 'Lojas Suspensas',
      iklan: 'Anúncios Pagos',
      hapus: 'Eliminar Loja',
    },
    adStatusStoreActive: (planLabel, dateStr) => `Anúncios Loja (${planLabel}) até ${dateStr}`,
    adStatusStoreExpired: 'Pacote de Anúncios Expirado',
    adStatusDevActive: 'Anúncios do Programador Ativos',
    adStatusUnset: 'Não Configurado',
    errFirestorePermission: (path) =>
      `Permissão negada no Firestore${path ? ` (${path})` : ''}. Verifique as regras do Firebase e tente novamente.`,
    errLoadVersion: 'Falha ao carregar configuração de versão do Firebase.',
    okSaveApkVersion: (ver, code) =>
      `Configuração de atualização APK v${ver} (Build #${code}) guardada no Firebase Firestore.`,
    errSaveApkVersion: 'Falha ao guardar configuração de atualização APK.',
    actUpdateApk: (ver, code) => `Atualizou config. APK v${ver} (#${code})`,
    actOfflineLogin: 'Entrou no painel Programador (Modo Offline)',
    errSessionExpired: 'Sessão de Programador expirada. Inicie sessão novamente.',
    errSyncDev: 'Falha ao sincronizar dados do programador.',
    okAutoRestored:
      'Dados de lojas e anúncios restaurados e sincronizados automaticamente deste dispositivo.',
    errLoadDev: 'Falha ao carregar dados do programador.',
    actOpenedMenu: (label) => `Abriu o menu ${label}`,
    errEnterDevPass: 'Introduza a palavra-passe do programador.',
    errWrongDevPass: 'Palavra-passe do programador incorreta.',
    errLoginFailed: 'Falha ao entrar.',
    okBackupExported: 'Ficheiro de cópia de segurança transferido deste dispositivo.',
    errBackupExport: 'Falha ao criar cópia de segurança.',
    okBackupRestored: (storesCount, mediaCount) =>
      `Restauradas ${storesCount} lojas e ${mediaCount} ficheiros de anúncios neste dispositivo.`,
    errBackupRestore: 'Falha ao restaurar cópia de segurança.',
    errRegStore: 'Falha ao registar loja.',
    okStoreRegistered: (name, total) =>
      `Loja "${name}" registada e ativada imediatamente (Total: ${total}).`,
    actRegisteredStore: (name, userId) => `Registou nova loja "${name}" (${userId})`,
    okPricingSaved:
      'Preços dos Planos da Loja, Anúncios e Descontos guardados e sincronizados com Vendas.',
    actPricingUpdated: 'Atualizou preços de planos e descontos',
    errPricingSave: 'Falha ao guardar configurações de preços.',
    okSalesCreated: (name, userId, region) =>
      `Conta comercial "${name}" (${userId}) para a região ${region} criada com sucesso.`,
    actSalesCreated: (name, userId) => `Criou conta comercial "${name}" (${userId})`,
    errSalesCreate: 'Falha ao criar conta comercial.',
    okSalesEnabled: (name) => `Conta comercial "${name}" reativada.`,
    okSalesDisabled: (name) => `Conta comercial "${name}" desativada.`,
    actSalesToggled: (enabled, name) =>
      `${enabled ? 'Ativou' : 'Desativou'} conta comercial "${name}"`,
    errSalesStatus: 'Falha ao alterar estado da conta comercial.',
    okSalesPassUpdated: (name, userId) =>
      `Palavra-passe comercial de "${name}" (${userId}) atualizada.`,
    actSalesPassUpdated: (name) => `Alterou palavra-passe de "${name}"`,
    errSalesPassSave: 'Falha ao alterar palavra-passe comercial.',
    reviewedByLabel: 'Programador',
    okReqApproved: (storeName, salesName, storeId) =>
      `Pedido da loja "${storeName}" (Comercial: ${salesName}) APROVADO E ATIVADO (Store ID #${storeId}). Proprietário e equipa já podem entrar.`,
    actReqApproved: (storeName, salesName, storeId) =>
      `Aprovou registo da loja "${storeName}" (${salesName}) -> Store ID #${storeId}`,
    errReqApprove: 'Falha ao aprovar pedido da loja.',
    defaultRejectReason: 'Os dados submetidos ainda não cumprem os requisitos.',
    okReqRejected: (storeName) => `Pedido da loja "${storeName}" marcado como Rejeitado.`,
    actReqRejected: (storeName, salesName) =>
      `Rejeitou pedido da loja "${storeName}" (${salesName})`,
    errReqReject: 'Falha ao rejeitar pedido da loja.',
    errAdActivate: 'Falha ao ativar pacote de anúncios.',
    okAdStoreActive: (planLabel, storeName) =>
      `Pacote Anúncios Loja (${planLabel}) para "${storeName}" ativo! O menu de Anúncios (10 Vídeos + 10 Banners) já aparece no portal da equipa.`,
    actAdStoreActive: (planLabel, storeName) =>
      `Ativou Anúncios Loja (${planLabel}) para "${storeName}"`,
    okAdDevActiveStay: (storeName) =>
      `Loja "${storeName}" ativa e Anúncios do Programador ativados automaticamente.`,
    okAdDevActiveGo: (storeName) =>
      `Modo Anúncios do Programador ativado para "${storeName}". Carregue até 10 vídeos e 10 banners abaixo.`,
    actAdDevActive: (storeName) => `Ativou Anúncios do Programador para "${storeName}"`,
    errAdConfig: 'Falha ao configurar anúncios pagos.',
    errRenewRequired: 'Nome da loja e ID da equipa são obrigatórios.',
    errRenewStaffPassMin: 'Nova palavra-passe da equipa deve ter pelo menos 4 caracteres.',
    errRenewOwnerPassMin: 'Nova palavra-passe do Proprietário deve ter pelo menos 4 caracteres.',
    errRenewSameUid: 'O ID da Equipa e o ID do Proprietário não podem ser iguais.',
    errRenewFailed: 'Falha ao renovar subscrição.',
    okRenewed: (storeName) =>
      `Subscrição de "${storeName}" renovada! Escolha uma opção de anúncios abaixo ou avance.`,
    actRenewed: (storeName) => `Renovou subscrição de "${storeName}"`,
    errRenewShort: 'Falha ao renovar subscrição.',
    errEditStore: 'Falha ao atualizar loja.',
    okEditStore: (storeName) => `Dados da loja "${storeName}" atualizados.`,
    actEditStore: (storeName) => `Atualizou dados da loja "${storeName}"`,
    errEditStoreData: 'Falha ao atualizar dados da loja.',
    errToggleStore: 'Falha ao alterar estado da loja.',
    okStoreEnabled: (storeName) => `Loja "${storeName}" reativada.`,
    okStoreDisabled: (storeName) =>
      `Loja "${storeName}" desativada (inacessível até ser reativada).`,
    actStoreEnabled: (storeName) => `Reativou loja "${storeName}"`,
    actStoreDisabled: (storeName) => `Desativou temporariamente loja "${storeName}"`,
    errStopSub: 'Falha ao suspender plano.',
    okSubStopped: (storeName) =>
      `Plano de "${storeName}" suspenso e movido para Lojas Suspensas.`,
    actSubStopped: (storeName) => `Suspendeu plano de "${storeName}"`,
    errStopSubShort: 'Falha ao suspender subscrição.',
    errDeleteStore: 'Falha ao eliminar loja.',
    okStoreDeleted: (storeName) =>
      `Todos os dados de "${storeName}" foram eliminados permanentemente.`,
    actStoreDeleted: (storeName) => `Eliminou permanentemente loja "${storeName}"`,
    errDeletePermanent: 'Falha ao eliminar permanentemente.',
    actDevAdsUpdated: 'Atualizou multimédia de Anúncios do Programador',

    paidAdsMenuFor: (name) => `Anúncios Pagos para “${name}”`,
    paidAdsMenuDesc:
      'Escolha o modo de anúncios em vídeo exibidos no topo e rodapé da página inicial:',
    storeAdTitle: 'Anúncios da Loja',
    storeAdDesc:
      'Escolha um pacote da loja (3, 6 ou 12 meses). O menu Anúncios Pagos (10 vídeos + 10 banners) será desbloqueado no Portal da Equipa.',
    storeAdBtn: 'Escolher Pacote Anúncios Loja →',
    devAdTitle: 'Anúncios do Programador',
    devAdDesc:
      'O Programador gere diretamente até 10 vídeos (máx. 3 min) e 10 banners exibidos no ecrã inicial da loja.',
    devAdBtn: 'Abrir Upload Anúncios Programador →',
    skipAdNote: 'Se avançar, os Anúncios do Programador serão ativados automaticamente.',
    activatingBtn: 'A ativar...',
    skipAdBtn: 'Saltar (Sem Pacote de Anúncios)',
    storeAdPlanPrefix: 'Anúncios Loja',
    storeAdPlanSub: (m) => `Desbloquear 10 vídeos no menu da equipa (${m})`,
    backToAdChoice: '← Voltar à Escolha de Anúncios',

    backToHome: 'Voltar ao Início',
    gateTitle: 'Acesso do Programador',
    gateSubtitle:
      'Área reservada ao Proprietário da Aplicação para registar lojas, definir planos, anúncios pagos e gerir acessos.',
    gatePassLabel: 'Palavra-passe do Programador',
    gatePassPlaceholder: 'Introduza a palavra-passe...',
    verifying: 'A verificar...',
    openDevPanelBtn: 'Abrir Painel do Programador',

    panelTitle: 'Painel do Programador e Proprietário',
    panelSubtitle:
      'Gerir base de lojas clientes, fila de aprovações comerciais, preços, anúncios e contas.',
    btnPricingTitle: 'Configurar preços dos Planos, Anúncios Pagos e descontos',
    btnPricingLabel: 'Preços e Descontos',
    btnApkTitle: 'Definir última versão APK no Firestore (app_config/version_info)',
    btnApkLabel: 'Atualizar APK',
    btnBackupTitle: 'Transferir cópia de segurança completa dos dados',
    btnBackupLabel: 'Cópia de Segurança',
    btnRestoreLabel: 'Restaurar Cópia',
    btnHomeLabel: 'Início',
    btnLogoutDev: 'Sair do Programador',
    deviceSyncTitle: 'Dados Guardados Automaticamente Neste Dispositivo',
    offlineBadge: 'Modo Offline',
    lastActivityLabel: 'Última Atividade:',

    tabPelangganTitle: 'Base de Dados de Lojas Clientes',
    tabPelangganSub:
      'Cada loja tem o seu nome, ID da equipa e armazenamento totalmente isolado.',
    registerStoreBtn: 'Registar Loja',
    thStoreName: 'Nome da Loja',
    thStaffOwnerId: 'ID Equipa e Proprietário',
    thProducts: 'Produtos',
    thSubStatus: 'Estado do Plano',
    thAdStatus: 'Estado dos Anúncios',
    thExpires: 'Expira em',
    thSettings: 'Definições',
    loadingStores: 'A carregar dados das lojas...',
    noStoresYet: 'Nenhuma loja registada. Clique em “Registar Loja” para começar.',
    staffPrefix: 'Equipa:',
    ownerPrefix: 'Proprietário:',
    statusSubActive: 'Subscrição Ativa',
    statusDisabled: 'Desativada',
    statusSubExpired: 'Plano Expirado',
    btnEdit: 'Editar',
    btnDisable: 'Desativar',
    btnEnable: 'Ativar',

    tabAntreanTitle: 'Fila de Pedidos Comerciais',
    tabAntreanSub:
      'Cada registo enviado pela equipa comercial entra aqui como inativo. Clique em Accept para ativar na base de dados.',
    filterPending: (n) => `Pendentes (${n})`,
    filterApproved: (n) => `Ativas (${n})`,
    filterRejected: (n) => `Rejeitadas (${n})`,
    filterAll: (n) => `Todas (${n})`,
    emptyPendingReqs: 'Sem novos pedidos a aguardar aprovação.',
    emptyFilterReqs: 'Sem registos de pedidos nesta categoria.',
    badgePending: 'A Aguardar Aprovação',
    badgeApproved: (id) => `Ativa / Aprovada${id ? ` (#${id})` : ''}`,
    badgeRejected: 'Rejeitada',
    submittedAt: (dt) => `Enviado em ${dt}`,
    storeCredsTitle: 'Credenciais da Loja',
    staffUidLabel: 'ID da Equipa:',
    ownerUidLabel: 'ID do Proprietário:',
    pkgCostTitle: 'Planos e Custos',
    storePkgLabel: 'Loja:',
    adPkgLabel: 'Anúncios:',
    adNoneLabel: 'Sem Anúncios',
    extraDiscountLabel: 'Desconto Extra:',
    finalTotalLabel: 'Total Final:',
    paymentNoteTitle: 'Nota de Pagamento:',
    paymentProofTitle: 'Clique para ampliar comprovativo',
    paymentProofAlt: 'Comprovativo de pagamento',
    rejectionReasonLabel: 'Motivo da Rejeição:',
    btnReject: 'Rejeitar',
    btnAcceptActivate: 'Accept e Ativar',

    tabSalesTitle: 'Gestão de Contas Comerciais',
    tabSalesSub:
      'Criar e gerir IDs e palavras-passe da equipa comercial. Comerciais apenas submetem novas lojas e acompanham os seus pedidos.',
    btnCloseSalesForm: 'Fechar Formulário',
    btnNewSalesAccount: 'Criar Nova Conta Comercial',
    formCreateSalesTitle: 'Criar Nova Conta Comercial',
    salesUidInputLabel: 'ID / Utilizador Comercial *',
    salesUidPlaceholder: 'Ex.: sales_andi',
    salesPassInputLabel: 'Palavra-passe Comercial *',
    salesPassPlaceholder: 'Mínimo 4 caracteres',
    salesNameInputLabel: 'Nome Completo *',
    salesNamePlaceholder: 'Ex.: João Silva',
    salesRegionInputLabel: 'Região / Área *',
    salesRegionPlaceholder: 'Ex.: Lisboa Sul',
    btnCancel: 'Cancelar',
    btnSaving: 'A guardar...',
    btnSaveSales: 'Guardar Conta Comercial',
    thSalesName: 'Nome Comercial',
    thUserId: 'ID Utilizador',
    thSalesRegion: 'Região',
    thActiveStores: 'Lojas Ativas',
    thPendingCount: 'Pendentes',
    thStatus: 'Estado',
    emptySalesAccounts:
      'Nenhuma conta comercial registada. Clique em “Criar Nova Conta Comercial”.',
    badgeSalesActive: 'Ativo',
    badgeSalesInactive: 'Inativo',
    btnChangePassword: 'Alterar Palavra-passe',

    tabBerlanggananTitle: 'Lojas Subscritas',
    tabBerlanggananSub:
      'Lojas com plano ativo. Se expirar ou for desativado, passam automaticamente para Lojas Suspensas.',
    emptyActiveSubscribers: 'Nenhuma loja com subscrição ativa de momento.',
    cardPackageLabel: 'Plano:',
    cardActiveStatus: 'Ativo',
    cardValidUntil: 'Válido até:',
    cardPaidAdsLabel: 'Anúncios Pagos:',
    cardSavedProducts: 'Produtos Guardados:',
    productsUnit: (n) => `${n} produtos`,
    btnEditNamePass: 'Editar Nome / Palavra-passe',
    btnManagePaidAds: 'Gerir Anúncios Pagos',
    btnStopPackage: 'Suspender Plano',

    tabBerhentiTitle: 'Lojas Suspensas / Expiradas',
    tabBerhentiSub:
      'Lojas expiradas ou desativadas aparecem aqui com produtos e stock preservados. Clique para renovar imediatamente.',
    renewTitleForm: (name) => `Renovar Subscrição · ${name}`,
    renewTitlePlan: 'Escolher Plano de Renovação',
    renewTitleAdsPrompt: 'Menu de Anúncios Pagos',
    renewTitleAdsPlan: 'Escolher Pacote de Anúncios da Loja',
    renewSubtitle: (count) =>
      `Dados preenchidos automaticamente. Todos os ${count} produtos e ajustes permanecem intactos.`,
    renewStoreNameLabel: 'Nome da Loja *',
    renewStaffUidLabel: 'ID da Equipa *',
    renewStaffPassLabel: 'Nova Palavra-passe Equipa (Opcional)',
    keepOldPassPlaceholder: 'Deixar vazio para manter a atual',
    renewOwnerUidLabel: 'ID do Proprietário',
    ownerPlaceholder: 'Ex.: owner_loja',
    renewOwnerPassLabel: 'Nova Palavra-passe Proprietário (Opcional)',
    btnProceedRenew: 'Continuar Renovação',
    renewPlanActivateNote: (m) => `Reativar conta por ${m}`,
    backToStoreData: '← Voltar aos Dados da Loja',
    emptyStoppedSubscribers: 'Sem lojas suspensas ou expiradas neste momento.',
    stoppedCardDisabled: 'Conta Desativada',
    stoppedCardExpired: 'Plano Expirado',
    stoppedSavedData: (n) => `Dados preservados: ${n} produtos`,
    clickToRenew: 'Clique para Renovar Subscrição →',

    devAdsManagerTitle: 'Anúncios do Programador (10 Vídeos máx. 3 min e 10 Banners)',
    devAdsManagerSubtitle:
      'Vídeos 16:9 com áudio aparecem acima e abaixo do destaque inicial; banners aparecem no rodapé para lojas no modo Anúncios do Programador.',
    perStoreAdTitle: 'Anúncios da Loja vs Anúncios do Programador por Loja',
    perStoreAdSub:
      'Ative um pacote de Anúncios da Loja (3/6/12 meses) para a equipa gerir o seu menu, ou use Anúncios do Programador.',
    perStoreAdRowMeta: 'Estado dos Anúncios:',
    btnChooseAdPackage: 'Escolher Pacote',

    tabHapusTitle: 'Eliminar Cliente (Loja Registada)',
    tabHapusSub:
      'Pesquise pelo nome ou ID da loja. A eliminação permanente apaga todos os produtos, stock, fotos, vídeos e relatórios.',
    searchStorePlaceholder: 'Pesquisar nome da loja ou ID...',
    emptyDeleteSearch: 'Nenhum cliente registado corresponde à pesquisa.',
    savedProductsCount: (n) => `${n} produtos guardados`,
    btnDeletePermanent: 'Eliminar Permanentemente',

    adModalTitle: (name) => `Anúncios Pagos · ${name}`,
    adModalSub: 'Escolha um pacote da Loja ou mude para Anúncios do Programador.',
    adModalSection1: '1. Pacote Anúncios da Loja (Portal da Equipa)',
    adModalActiveMonths: (m) => `Ativo ${m}`,
    adModalSection2: '2. Modo Anúncios do Programador',
    adModalSection2Sub: 'Exibe até 10 vídeos promocionais carregados pelo Programador.',
    adModalUseDevAds: 'Usar Anúncios do Programador',

    editModalTitle: (name) => `Editar Loja · ${name}`,
    editNewStaffPassLabel: 'Nova Palavra-passe Equipa (Opcional)',
    keepPassPlaceholder: 'Deixar vazio para não alterar',
    ownerMenuAccessTitle: 'Acesso Menu Proprietário',
    editNewOwnerPassLabel: 'Nova Palavra-passe Proprietário (Opcional)',
    btnSaveChanges: 'Guardar Alterações',

    deleteModalTitle: 'Eliminar Permanentemente Todos os Dados?',
    deleteModalDescPrefix: 'Está prestes a eliminar permanentemente a loja',
    deleteModalDescSuffix:
      'Todos os produtos, preços, stock, fotos, vídeos, pesquisas, avaliações e relatórios serão apagados para sempre.',
    btnDeleting: 'A eliminar...',
    btnConfirmDelete: 'Sim, Eliminar Permanentemente',

    apkModalTitle: 'Definições de Atualização APK (Firebase)',
    apkModalSub: (ver, code) =>
      `Documento app_config/version_info · Versão atual: v${ver} (#${code})`,
    apkModalLoading: 'A carregar configuração do Firebase...',
    apkLatestVerLabel: 'latest_version (ex.: 1.0.1)',
    apkVerCodeLabel: 'version_code (inteiro, ex.: 2)',
    apkUrlLabel: 'apk_download_url (Link direto .apk, ex.: GitHub Releases)',
    apkNotesLabel: 'release_notes (Notas da versão)',
    apkNotesPlaceholder: '- Melhorias na sincronização em tempo real\n- Estabilidade da impressora Bluetooth',
    apkForceLabel: 'force_update (Atualização Obrigatória)',
    apkForceDesc:
      'Se marcado, o botão "Mais Tarde" é ocultado e o utilizador deve atualizar para continuar.',
    btnSaveFirestore: 'Guardar no Firestore',

    pricingModalTitle: 'Personalizar Preços e Descontos',
    pricingModalSub:
      'Edite o nome, preço normal e desconto de cada pacote. As alterações são sincronizadas em tempo real com o registo e anúncios.',
    pricingSection1: '1. Pacotes de Loja Registada',
    pricingSection1Sub: 'Personalize individualmente cada plano de subscrição de loja.',
    pricingSection2: '2. Pacotes de Anúncios Pagos',
    pricingSection2Sub: 'Personalize individualmente cada pacote de exibição de anúncios.',
    pricingPkgNameLabel: 'Nome do Pacote',
    pricingBasePriceLabel: 'Preço Normal (Rp)',
    pricingDiscountToggleLabel: 'Desconto do Pacote',
    pricingDiscountActive: 'Ativo',
    pricingDiscountInactive: 'Inativo',
    pricingDiscountTypeLabel: 'Tipo de Desconto',
    pricingDiscountValLabel: 'Valor do Desconto',
    pricingFinalPricePreview: 'Preço Final Exibido',
    pricingSaveAmount: (amt) => `Poupa ${amt}`,
    pricingNoDiscountApplied: 'Sem desconto aplicado',
    pricingResetDefaultBtn: 'Repor Padrão',
    pricingErrEmptyName: 'Todos os nomes de pacotes são obrigatórios.',
    pricingStoreDiscLabel: 'Desconto Promo Planos de Loja',
    pricingStoreDiscValLabel: 'Valor do Desconto Loja',
    pricingAdDiscLabel: 'Desconto Promo Anúncios',
    pricingAdDiscValLabel: 'Valor do Desconto Anúncios',
    discNone: 'Sem Desconto',
    discPercent: 'Percentagem (%)',
    discNominal: 'Valor Fixo (Rp)',
    btnSavePricing: 'Guardar Alterações',

    resetSalesModalTitle: (name) => `Alterar Palavra-passe Comercial · ${name}`,
    resetSalesUidPrefix: 'ID Comercial:',
    resetSalesNewPassLabel: 'Nova Palavra-passe *',
    btnSavePassword: 'Guardar Palavra-passe',

    approveModalTitle: (name) => `Aceitar e Ativar Loja · ${name}`,
    approveSubPlanLabel: 'Plano da Loja',
    approveAdModeLabel: 'Modo de Anúncios Pagos',
    approveAdStoreOpt: 'Anúncios da Loja (Autogeridos)',
    approveAdDevOpt: 'Anúncios do Programador',
    approveAdNoneOpt: 'Sem Pacote de Anúncios',
    approveAdDurLabel: 'Duração Anúncios da Loja',
    approveExtraDiscLabel: 'Desconto Adicional',
    approveDiscValLabel: 'Valor do Desconto',
    approvePayNoteLabel: 'Nota de Pagamento',
    approveTotalLabel: 'Total Final Aprovado',
    approvingStoreBtn: 'A ativar loja...',
    btnConfirmAccept: 'Confirmar Accept e Ativar',

    rejectModalTitle: (name) => `Rejeitar Pedido · ${name}`,
    rejectReasonInputLabel: 'Motivo da Rejeição (Exibido ao Comercial)',
    rejectReasonPlaceholder: 'Ex.: Comprovativo inválido ou ID precisa de correção.',
    btnProcessing: 'A processar...',
    btnConfirmReject: 'Rejeitar Pedido',
  },
  ms: {
    tabs: {
      pelanggan: 'Pelanggan',
      antrean: 'Barisan Permohonan',
      sales: 'Akaun Jualan',
      berlangganan: 'Kedai Langganan',
      berhenti: 'Kedai Berhenti',
      iklan: 'Iklan Berbayar',
      hapus: 'Padam Pelanggan',
    },
    adStatusStoreActive: (planLabel, dateStr) => `Iklan Kedai (${planLabel}) hingga ${dateStr}`,
    adStatusStoreExpired: 'Pakej Iklan Kedai Tamat',
    adStatusDevActive: 'Iklan Pembangun Aktif',
    adStatusUnset: 'Belum Ditetapkan',
    errFirestorePermission: (path) =>
      `Akses Firestore ditolak${path ? ` (${path})` : ''}. Pastikan peraturan Firebase aktif dan cuba lagi.`,
    errLoadVersion: 'Gagal memuatkan tetapan versi daripada Firebase.',
    okSaveApkVersion: (ver, code) =>
      `Tetapan kemas kini APK v${ver} (Build #${code}) berjaya disimpan ke Firebase Firestore.`,
    errSaveApkVersion: 'Gagal menyimpan tetapan kemas kini APK.',
    actUpdateApk: (ver, code) => `Mengemas kini konfigurasi APK v${ver} (#${code})`,
    actOfflineLogin: 'Masuk panel Pembangun (Mod Luar Talian)',
    errSessionExpired: 'Sesi Pembangun telah tamat. Sila log masuk semula.',
    errSyncDev: 'Gagal menyegerakkan data pembangun.',
    okAutoRestored:
      'Data kedai & iklan Pembangun dipulihkan dan disegerakkan secara automatik daripada peranti ini.',
    errLoadDev: 'Gagal memuatkan data pembangun.',
    actOpenedMenu: (label) => `Membuka menu ${label}`,
    errEnterDevPass: 'Masukkan kata laluan pembangun.',
    errWrongDevPass: 'Kata laluan pembangun salah.',
    errLoginFailed: 'Gagal log masuk.',
    okBackupExported: 'Fail sandaran lengkap Pembangun berjaya dimuat turun.',
    errBackupExport: 'Gagal mencipta fail sandaran Pembangun.',
    okBackupRestored: (storesCount, mediaCount) =>
      `Berjaya memulihkan ${storesCount} data kedai dan ${mediaCount} media iklan ke peranti ini.`,
    errBackupRestore: 'Gagal memulihkan fail sandaran Pembangun.',
    errRegStore: 'Gagal mendaftarkan kedai.',
    okStoreRegistered: (name, total) =>
      `Kedai "${name}" berjaya didaftarkan dan terus aktif (Jumlah: ${total}).`,
    actRegisteredStore: (name, userId) => `Mendaftarkan kedai baharu "${name}" (${userId})`,
    okPricingSaved:
      'Tetapan harga Pakej Kedai, Pakej Iklan, dan Diskaun berjaya disimpan serta disegerakkan ke Jualan.',
    actPricingUpdated: 'Mengemas kini harga pakej kedai, iklan & diskaun',
    errPricingSave: 'Gagal menyimpan tetapan harga.',
    okSalesCreated: (name, userId, region) =>
      `Akaun Jualan "${name}" (${userId}) untuk kawasan ${region} berjaya dicipta.`,
    actSalesCreated: (name, userId) => `Mencipta akaun Jualan "${name}" (${userId})`,
    errSalesCreate: 'Gagal mencipta akaun Jualan.',
    okSalesEnabled: (name) => `Akaun Jualan "${name}" diaktifkan semula.`,
    okSalesDisabled: (name) => `Akaun Jualan "${name}" dinyahaktifkan.`,
    actSalesToggled: (enabled, name) =>
      `${enabled ? 'Mengaktifkan' : 'Menyahaktifkan'} akaun Jualan "${name}"`,
    errSalesStatus: 'Gagal menukar status akaun Jualan.',
    okSalesPassUpdated: (name, userId) =>
      `Kata laluan Jualan "${name}" (${userId}) berjaya dikemas kini.`,
    actSalesPassUpdated: (name) => `Menukar kata laluan akaun Jualan "${name}"`,
    errSalesPassSave: 'Gagal menukar kata laluan Jualan.',
    reviewedByLabel: 'Pembangun',
    okReqApproved: (storeName, salesName, storeId) =>
      `Permohonan kedai "${storeName}" daripada Jualan ${salesName} DILULUSKAN & DIAKTIFKAN (Store ID #${storeId}). Pemilik & Kakitangan kini boleh log masuk.`,
    actReqApproved: (storeName, salesName, storeId) =>
      `Meluluskan pendaftaran "${storeName}" (${salesName}) -> Store ID #${storeId}`,
    errReqApprove: 'Gagal meluluskan permohonan kedai.',
    defaultRejectReason: 'Maklumat permohonan belum memenuhi syarat.',
    okReqRejected: (storeName) => `Permohonan kedai "${storeName}" ditandakan Ditolak.`,
    actReqRejected: (storeName, salesName) =>
      `Menolak permohonan kedai "${storeName}" (${salesName})`,
    errReqReject: 'Gagal menolak permohonan kedai.',
    errAdActivate: 'Gagal mengaktifkan pakej iklan.',
    okAdStoreActive: (planLabel, storeName) =>
      `Pakej Iklan Kedai (${planLabel}) untuk "${storeName}" aktif! Menu Iklan Berbayar (10 Video + 10 Sepanduk) kini tersedia di portal Kakitangan Kedai.`,
    actAdStoreActive: (planLabel, storeName) =>
      `Mengaktifkan Pakej Iklan Kedai (${planLabel}) untuk "${storeName}"`,
    okAdDevActiveStay: (storeName) =>
      `Kedai "${storeName}" aktif dan Iklan Pembangun diaktifkan secara automatik.`,
    okAdDevActiveGo: (storeName) =>
      `Mod Iklan Pembangun diaktifkan untuk "${storeName}". Sila muat naik sehingga 10 video & 10 sepanduk di bawah.`,
    actAdDevActive: (storeName) => `Mengaktifkan Iklan Pembangun untuk "${storeName}"`,
    errAdConfig: 'Gagal menetapkan iklan berbayar.',
    errRenewRequired: 'Nama kedai dan ID Pengguna kakitangan wajib diisi.',
    errRenewStaffPassMin: 'Kata laluan kakitangan baharu minimum 4 aksara.',
    errRenewOwnerPassMin: 'Kata laluan Pemilik baharu minimum 4 aksara.',
    errRenewSameUid: 'ID Pengguna Kakitangan dan ID Pengguna Pemilik tidak boleh sama.',
    errRenewFailed: 'Gagal memperbaharui langganan.',
    okRenewed: (storeName) =>
      `Langganan "${storeName}" berjaya diperbaharui! Pilih pilihan Iklan Berbayar di bawah atau langkau.`,
    actRenewed: (storeName) => `Memperbaharui langganan kedai "${storeName}"`,
    errRenewShort: 'Gagal memperbaharui langganan.',
    errEditStore: 'Gagal mengemas kini kedai.',
    okEditStore: (storeName) => `Data kedai "${storeName}" berjaya dikemas kini.`,
    actEditStore: (storeName) => `Mengemas kini data kedai "${storeName}"`,
    errEditStoreData: 'Gagal mengemas kini data kedai.',
    errToggleStore: 'Gagal menukar status kedai.',
    okStoreEnabled: (storeName) => `Kedai "${storeName}" diaktifkan semula.`,
    okStoreDisabled: (storeName) =>
      `Kedai "${storeName}" dinyahaktifkan (tidak boleh diakses sehingga diaktifkan semula).`,
    actStoreEnabled: (storeName) => `Mengaktifkan semula kedai "${storeName}"`,
    actStoreDisabled: (storeName) => `Menyahaktifkan sementara kedai "${storeName}"`,
    errStopSub: 'Gagal menghentikan pakej langganan.',
    okSubStopped: (storeName) =>
      `Tempoh pakej "${storeName}" dihentikan dan dipindahkan ke senarai Kedai Berhenti.`,
    actSubStopped: (storeName) => `Menghentikan langganan "${storeName}"`,
    errStopSubShort: 'Gagal menghentikan langganan.',
    errDeleteStore: 'Gagal memadam kedai.',
    okStoreDeleted: (storeName) =>
      `Semua data "${storeName}" telah dipadam secara kekal daripada storan.`,
    actStoreDeleted: (storeName) => `Memadam kekal data kedai "${storeName}"`,
    errDeletePermanent: 'Gagal memadam secara kekal.',
    actDevAdsUpdated: 'Mengemas kini media Iklan Pembangun',

    paidAdsMenuFor: (name) => `Menu Iklan Berbayar untuk “${name}”`,
    paidAdsMenuDesc:
      'Pilih jenis iklan video yang dipaparkan di bahagian atas & bawah halaman utama aplikasi:',
    storeAdTitle: 'Iklan Kedai',
    storeAdDesc:
      'Pilih pakej iklan kedai (3, 6, atau 12 bulan). Menu Iklan Berbayar (10 video + 10 sepanduk) akan dibuka secara automatik di portal Kakitangan Kedai.',
    storeAdBtn: 'Pilih Pakej Iklan Kedai →',
    devAdTitle: 'Iklan Pembangun',
    devAdDesc:
      'Pembangun mengurus terus sehingga 10 video (maks. 3 minit) & 10 sepanduk iklan yang dipaparkan di laman utama kedai.',
    devAdBtn: 'Buka Muat Naik Iklan Pembangun →',
    skipAdNote: 'Jika dilangkau, ciri Iklan Pembangun diaktifkan secara automatik.',
    activatingBtn: 'Mengaktifkan...',
    skipAdBtn: 'Langkau (Tanpa Pakej Iklan)',
    storeAdPlanPrefix: 'Iklan Kedai',
    storeAdPlanSub: (m) => `Buka 10 slot video di menu Kakitangan Kedai (${m})`,
    backToAdChoice: '← Kembali ke Pilihan Iklan',

    backToHome: 'Kembali ke Utama',
    gateTitle: 'Akses Pembangun',
    gateSubtitle:
      'Ruangan ini dikunci khas untuk Pemilik Aplikasi bagi mendaftar kedai pelanggan, mengurus pakej langganan, iklan berbayar, dan akses kedai.',
    gatePassLabel: 'Kata Laluan Pembangun',
    gatePassPlaceholder: 'Masukkan kata laluan pembangun...',
    verifying: 'Mengesahkan...',
    openDevPanelBtn: 'Buka Panel Pembangun',

    panelTitle: 'Panel Pembangun & Pemilik Aplikasi',
    panelSubtitle:
      'Urus pangkalan data kedai pelanggan, barisan permohonan Jualan, harga pakej, iklan dan akaun.',
    btnPricingTitle: 'Tetapkan harga Pakej Kedai, Iklan Berbayar dan promosi diskaun',
    btnPricingLabel: 'Harga & Diskaun',
    btnApkTitle: 'Tetapkan versi APK terkini di Firebase Firestore (app_config/version_info)',
    btnApkLabel: 'Kemas Kini APK',
    btnBackupTitle: 'Simpan sandaran penuh semua data Pembangun ke fail',
    btnBackupLabel: 'Sandaran Data',
    btnRestoreLabel: 'Pulihkan Sandaran',
    btnHomeLabel: 'Utama',
    btnLogoutDev: 'Log Keluar Pembangun',
    deviceSyncTitle: 'Data Pembangun Disimpan Automatik pada Peranti Ini',
    offlineBadge: 'Mod Luar Talian',
    lastActivityLabel: 'Aktiviti Terakhir:',

    tabPelangganTitle: 'Pangkalan Data Kedai Pelanggan',
    tabPelangganSub:
      'Setiap kedai mempunyai nama kedai, ID kakitangan dan storan data yang terasing sepenuhnya.',
    registerStoreBtn: 'Daftar Kedai',
    thStoreName: 'Nama Kedai',
    thStaffOwnerId: 'ID Kakitangan & Pemilik',
    thProducts: 'Produk',
    thSubStatus: 'Status Langganan',
    thAdStatus: 'Status Iklan',
    thExpires: 'Tamat Tempoh',
    thSettings: 'Tetapan',
    loadingStores: 'Memuatkan data kedai...',
    noStoresYet: 'Belum ada kedai berdaftar. Klik “Daftar Kedai” untuk bermula.',
    staffPrefix: 'Kakitangan:',
    ownerPrefix: 'Pemilik:',
    statusSubActive: 'Langganan Aktif',
    statusDisabled: 'Dinyahaktifkan',
    statusSubExpired: 'Pakej Tamat',
    btnEdit: 'Edit',
    btnDisable: 'Nyahaktifkan',
    btnEnable: 'Aktifkan',

    tabAntreanTitle: 'Barisan Permohonan Kedai daripada Jualan',
    tabAntreanSub:
      'Setiap pendaftaran daripada Jualan masuk ke barisan ini dalam status belum aktif. Klik Accept untuk mengaktifkan kedai.',
    filterPending: (n) => `Menunggu (${n})`,
    filterApproved: (n) => `Aktif (${n})`,
    filterRejected: (n) => `Ditolak (${n})`,
    filterAll: (n) => `Semua (${n})`,
    emptyPendingReqs: 'Tiada permohonan kedai baharu yang menunggu kelulusan.',
    emptyFilterReqs: 'Tiada rekod permohonan kedai dalam kategori ini.',
    badgePending: 'Menunggu Kelulusan',
    badgeApproved: (id) => `Aktif / Diluluskan${id ? ` (#${id})` : ''}`,
    badgeRejected: 'Ditolak',
    submittedAt: (dt) => `Dihantar pada ${dt}`,
    storeCredsTitle: 'Kelayakan Kedai',
    staffUidLabel: 'ID Kakitangan:',
    ownerUidLabel: 'ID Pemilik:',
    pkgCostTitle: 'Pakej & Kos',
    storePkgLabel: 'Kedai:',
    adPkgLabel: 'Iklan:',
    adNoneLabel: 'Tanpa Iklan',
    extraDiscountLabel: 'Diskaun Tambahan:',
    finalTotalLabel: 'Jumlah Akhir:',
    paymentNoteTitle: 'Nota Pembayaran:',
    paymentProofTitle: 'Klik untuk besarkan bukti pembayaran',
    paymentProofAlt: 'Bukti pembayaran',
    rejectionReasonLabel: 'Sebab Penolakan:',
    btnReject: 'Tolak',
    btnAcceptActivate: 'Accept & Aktifkan',

    tabSalesTitle: 'Pengurusan Akaun Jualan',
    tabSalesSub:
      'Cipta dan urus ID Pengguna & Kata Laluan pasukan Jualan. Jualan hanya boleh menghantar permohonan kedai baharu dan memantau statusnya.',
    btnCloseSalesForm: 'Tutup Borang Jualan',
    btnNewSalesAccount: 'Cipta Akaun Jualan Baharu',
    formCreateSalesTitle: 'Cipta Akaun Jualan Baharu',
    salesUidInputLabel: 'ID Pengguna / Nama Pengguna Jualan *',
    salesUidPlaceholder: 'Contoh: sales_andi',
    salesPassInputLabel: 'Kata Laluan Jualan *',
    salesPassPlaceholder: 'Minimum 4 aksara',
    salesNameInputLabel: 'Nama Penuh Jualan *',
    salesNamePlaceholder: 'Contoh: Ahmad Razak',
    salesRegionInputLabel: 'Kawasan / Daerah Tugas *',
    salesRegionPlaceholder: 'Contoh: Kuala Lumpur Selatan',
    btnCancel: 'Batal',
    btnSaving: 'Menyimpan...',
    btnSaveSales: 'Simpan Akaun Jualan',
    thSalesName: 'Nama Jualan',
    thUserId: 'ID Pengguna',
    thSalesRegion: 'Kawasan Tugas',
    thActiveStores: 'Kedai Aktif',
    thPendingCount: 'Menunggu',
    thStatus: 'Status',
    emptySalesAccounts:
      'Belum ada akaun Jualan berdaftar. Klik “Cipta Akaun Jualan Baharu” untuk menambah.',
    badgeSalesActive: 'Aktif',
    badgeSalesInactive: 'Tidak Aktif',
    btnChangePassword: 'Tukar Kata Laluan',

    tabBerlanggananTitle: 'Kedai Yang Melanggan',
    tabBerlanggananSub:
      'Senarai kedai dengan pakej aktif. Jika tamat tempoh atau dinyahaktifkan, kedai berpindah automatik ke Kedai Berhenti.',
    emptyActiveSubscribers: 'Belum ada kedai yang sedang melanggan secara aktif.',
    cardPackageLabel: 'Pakej:',
    cardActiveStatus: 'Aktif',
    cardValidUntil: 'Sah sehingga:',
    cardPaidAdsLabel: 'Iklan Berbayar:',
    cardSavedProducts: 'Data Produk Disimpan:',
    productsUnit: (n) => `${n} produk`,
    btnEditNamePass: 'Edit Nama / Kata Laluan',
    btnManagePaidAds: 'Urus Iklan Berbayar',
    btnStopPackage: 'Hentikan Pakej',

    tabBerhentiTitle: 'Kedai Berhenti / Tamat Tempoh',
    tabBerhentiSub:
      'Kedai yang tamat tempoh atau dinyahaktifkan dipaparkan di sini dengan semua produk & stok kekal utuh. Klik untuk perbaharui segera.',
    renewTitleForm: (name) => `Perbaharui Langganan · ${name}`,
    renewTitlePlan: 'Pilih Pakej Pembaharuan Langganan',
    renewTitleAdsPrompt: 'Menu Iklan Berbayar',
    renewTitleAdsPlan: 'Pilih Pakej Iklan Kedai',
    renewSubtitle: (count) =>
      `Maklumat pendaftaran diisi automatik. Kesemua ${count} produk dan kemas kini kakitangan kekal utuh.`,
    renewStoreNameLabel: 'Nama Kedai *',
    renewStaffUidLabel: 'ID Pengguna Kakitangan Kedai *',
    renewStaffPassLabel: 'Kata Laluan Kakitangan Baharu (Pilihan)',
    keepOldPassPlaceholder: 'Kosongkan untuk kekalkan kata laluan lama',
    renewOwnerUidLabel: 'ID Pengguna Pemilik',
    ownerPlaceholder: 'Contoh: owner_kedai',
    renewOwnerPassLabel: 'Kata Laluan Pemilik Baharu (Pilihan)',
    btnProceedRenew: 'Teruskan Langganan',
    renewPlanActivateNote: (m) => `Aktifkan semula akaun untuk ${m}`,
    backToStoreData: '← Kembali ke Data Kedai',
    emptyStoppedSubscribers: 'Tiada kedai yang berhenti melanggan buat masa ini.',
    stoppedCardDisabled: 'Akaun Dinyahaktifkan',
    stoppedCardExpired: 'Tempoh Pakej Tamat',
    stoppedSavedData: (n) => `Data tersimpan utuh: ${n} produk`,
    clickToRenew: 'Klik untuk Perbaharui Langganan →',

    devAdsManagerTitle: 'Iklan Pembangun (10 Video Maks. 3 Minit & 10 Sepanduk)',
    devAdsManagerSubtitle:
      'Video 16:9 bersuara automatik dipaparkan di atas dan bawah halaman utama, manakala sepanduk di bahagian paling bawah untuk kedai mod Iklan Pembangun.',
    perStoreAdTitle: 'Tetapan Iklan Kedai vs Iklan Pembangun setiap Kedai',
    perStoreAdSub:
      'Aktifkan pakej Iklan Kedai (3/6/12 bulan) supaya kakitangan mengurus menu sendiri, atau gunakan Iklan Pembangun.',
    perStoreAdRowMeta: 'Status Iklan:',
    btnChooseAdPackage: 'Pilih Pakej Iklan',

    tabHapusTitle: 'Padam Pelanggan (Kedai Berdaftar)',
    tabHapusSub:
      'Cari nama kedai atau ID Pengguna. Pemadaman kekal akan memadamkan semua storan data kedai tersebut (produk, stok, foto, video iklan & laporan).',
    searchStorePlaceholder: 'Cari nama kedai atau ID Pengguna...',
    emptyDeleteSearch: 'Tiada pelanggan berdaftar yang sepadan dengan carian.',
    savedProductsCount: (n) => `${n} produk disimpan`,
    btnDeletePermanent: 'Padam Secara Kekal',

    adModalTitle: (name) => `Iklan Berbayar · ${name}`,
    adModalSub: 'Pilih pakej Iklan Kedai atau tukar kepada Iklan Pembangun.',
    adModalSection1: '1. Pakej Iklan Kedai (Menu Kakitangan)',
    adModalActiveMonths: (m) => `Aktif ${m}`,
    adModalSection2: '2. Mod Iklan Pembangun',
    adModalSection2Sub: 'Memaparkan sehingga 10 video promosi yang dimuat naik Pembangun.',
    adModalUseDevAds: 'Guna Iklan Pembangun',

    editModalTitle: (name) => `Ubah Data Kedai · ${name}`,
    editNewStaffPassLabel: 'Tetapkan Kata Laluan Kakitangan Baharu (Pilihan)',
    keepPassPlaceholder: 'Kosongkan jika tidak menukar kata laluan',
    ownerMenuAccessTitle: 'Akses Menu Pemilik',
    editNewOwnerPassLabel: 'Tetapkan Kata Laluan Pemilik Baharu (Pilihan)',
    btnSaveChanges: 'Simpan Perubahan',

    deleteModalTitle: 'Padam Kekal Kesemua Data Kedai?',
    deleteModalDescPrefix: 'Anda akan memadam secara kekal kedai',
    deleteModalDescSuffix:
      'Semua produk, harga, stok, foto, video iklan, log carian, penilaian dan laporan kedai ini akan terpadam selama-lamanya.',
    btnDeleting: 'Memadam...',
    btnConfirmDelete: 'Ya, Padam Secara Kekal',

    apkModalTitle: 'Tetapan Kemas Kini APK (Firebase)',
    apkModalSub: (ver, code) =>
      `Dokumen global app_config/version_info · Versi binaan semasa: v${ver} (#${code})`,
    apkModalLoading: 'Memuatkan konfigurasi versi daripada Firebase...',
    apkLatestVerLabel: 'latest_version (cth: 1.0.1)',
    apkVerCodeLabel: 'version_code (integer, cth: 2)',
    apkUrlLabel: 'apk_download_url (Pautan terus .apk, cth: GitHub Releases)',
    apkNotesLabel: 'release_notes (Nota keluaran)',
    apkNotesPlaceholder: '- Penambahbaikan penyegerakan masa nyata\n- Kestabilan pencetak Bluetooth',
    apkForceLabel: 'force_update (Kemas Kini Wajib)',
    apkForceDesc:
      'Jika ditanda, butang "Nanti" disembunyikan dan pengguna wajib memuat turun versi terkini untuk meneruskan.',
    btnSaveFirestore: 'Simpan ke Firestore',

    pricingModalTitle: 'Tetapkan Harga & Diskaun Pakej',
    pricingModalSub:
      'Ubah nama pakej, harga biasa dan diskaun bagi setiap pakej. Perubahan disegerakkan secara masa nyata ke halaman pendaftaran & iklan.',
    pricingSection1: '1. Pakej Kedai Berdaftar',
    pricingSection1Sub: 'Ubah suai setiap pakej langganan pendaftaran kedai.',
    pricingSection2: '2. Pakej Iklan Berbayar',
    pricingSection2Sub: 'Ubah suai setiap pakej paparan iklan jenama.',
    pricingPkgNameLabel: 'Nama Pakej',
    pricingBasePriceLabel: 'Harga Biasa (Rp)',
    pricingDiscountToggleLabel: 'Diskaun Pakej',
    pricingDiscountActive: 'Aktif',
    pricingDiscountInactive: 'Tidak Aktif',
    pricingDiscountTypeLabel: 'Jenis Diskaun',
    pricingDiscountValLabel: 'Nilai Diskaun',
    pricingFinalPricePreview: 'Harga Akhir Dipaparkan',
    pricingSaveAmount: (amt) => `Jimat ${amt}`,
    pricingNoDiscountApplied: 'Tiada diskaun dikenakan',
    pricingResetDefaultBtn: 'Set Semula',
    pricingErrEmptyName: 'Semua nama pakej wajib diisi.',
    pricingStoreDiscLabel: 'Diskaun Promo Pakej Kedai',
    pricingStoreDiscValLabel: 'Nilai Diskaun Pakej Kedai',
    pricingAdDiscLabel: 'Diskaun Promo Pakej Iklan',
    pricingAdDiscValLabel: 'Nilai Diskaun Pakej Iklan',
    discNone: 'Tanpa Diskaun',
    discPercent: 'Peratus (%)',
    discNominal: 'Potongan Tetap (Rp)',
    btnSavePricing: 'Simpan Perubahan',

    resetSalesModalTitle: (name) => `Tukar Kata Laluan Jualan · ${name}`,
    resetSalesUidPrefix: 'ID Pengguna Jualan:',
    resetSalesNewPassLabel: 'Kata Laluan Jualan Baharu *',
    btnSavePassword: 'Simpan Kata Laluan',

    approveModalTitle: (name) => `Terima & Aktifkan Kedai · ${name}`,
    approveSubPlanLabel: 'Pakej Langganan Kedai',
    approveAdModeLabel: 'Mod Iklan Berbayar',
    approveAdStoreOpt: 'Iklan Kedai (Urus Sendiri)',
    approveAdDevOpt: 'Iklan Pembangun',
    approveAdNoneOpt: 'Tanpa Pakej Iklan',
    approveAdDurLabel: 'Tempoh Pakej Iklan Kedai',
    approveExtraDiscLabel: 'Diskaun Tambahan',
    approveDiscValLabel: 'Nilai Diskaun',
    approvePayNoteLabel: 'Nota Pembayaran',
    approveTotalLabel: 'Jumlah Akhir Diluluskan',
    approvingStoreBtn: 'Mengaktifkan Kedai...',
    btnConfirmAccept: 'Sahkan Accept & Aktifkan',

    rejectModalTitle: (name) => `Tolak Permohonan · ${name}`,
    rejectReasonInputLabel: 'Sebab Penolakan (Dipaparkan kepada Jualan)',
    rejectReasonPlaceholder:
      'Contoh: Bukti pembayaran tidak sepadan atau ID Pengguna perlu dibetulkan.',
    btnProcessing: 'Memproses...',
    btnConfirmReject: 'Tolak Permohonan',
  },
};
