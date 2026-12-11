import type { AppLanguage } from '../types';
import type { DevTab } from '../../types';

export interface DeveloperPortalCopy {
  tabs: Record<DevTab, string>;
  backToHome: string;
  gateTitle: string;
  gateSubtitle: string;
  gatePassLabel: string;
  gatePassPlaceholder: string;
  verifying: string;
  openDevPanelBtn: string;
  panelTitle: string;
  panelSubtitle: string;
  btnApkLabel: string;
  btnBackupLabel: string;
  btnRestoreLabel: string;
  btnHomeLabel: string;
  btnLogoutDev: string;
  offlineBadge: string;
  errEnterDevPass: string;
  errWrongDevPass: string;
  errLoginFailed: string;
  errSessionExpired: string;
  okBackupExported: string;
  errBackupExport: string;
  okBackupRestored: (storesCount: number, mediaCount: number) => string;
  errBackupRestore: string;
  okSaveApkVersion: (ver: string, code: number) => string;
  errSaveApkVersion: string;
  btnDeleting: string;
  btnConfirmDelete: string;
  btnCancel: string;
  btnSaving: string;
  btnSaveChanges: string;
  btnSaveFirestore: string;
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
}

const ID_DEV: DeveloperPortalCopy = {
  tabs: {
    pelanggan: 'Daftar Toko',
    tagihan: 'Biaya Layanan',
    kategori: 'Kategori Usaha',
    iklan: 'Iklan Aplikasi',
    hapus: 'Hapus Toko',
  },
  backToHome: 'Kembali ke Beranda',
  gateTitle: 'Akses Pengembang Duluin',
  gateSubtitle: 'Masuk untuk mengelola toko terdaftar, kategori usaha, iklan aplikasi, dan pembaruan APK.',
  gatePassLabel: 'Password Pengembang',
  gatePassPlaceholder: 'Masukkan password pengembang...',
  verifying: 'Memverifikasi...',
  openDevPanelBtn: 'Buka Panel Pengembang',
  panelTitle: 'Panel Pengembang Duluin',
  panelSubtitle: 'Kelola toko terdaftar, kategori usaha, target iklan aplikasi, dan versi APK.',
  btnApkLabel: 'Update APK',
  btnBackupLabel: 'Backup Data',
  btnRestoreLabel: 'Pulihkan Backup',
  btnHomeLabel: 'Beranda',
  btnLogoutDev: 'Keluar',
  offlineBadge: 'Mode Offline',
  errEnterDevPass: 'Masukkan password pengembang.',
  errWrongDevPass: 'Password pengembang salah.',
  errLoginFailed: 'Gagal masuk.',
  errSessionExpired: 'Sesi Pengembang telah berakhir.',
  okBackupExported: 'File backup data Pengembang berhasil diunduh.',
  errBackupExport: 'Gagal membuat file backup Pengembang.',
  okBackupRestored: (storesCount, mediaCount) =>
    `Berhasil memulihkan ${storesCount} toko dan ${mediaCount} media iklan.`,
  errBackupRestore: 'Gagal memulihkan file backup Pengembang.',
  okSaveApkVersion: (ver, code) =>
    `Pengaturan update APK v${ver} (#${code}) berhasil disimpan ke Firestore.`,
  errSaveApkVersion: 'Gagal menyimpan pengaturan update APK.',
  btnDeleting: 'Menghapus...',
  btnConfirmDelete: 'Ya, Hapus Permanen',
  btnCancel: 'Batal',
  btnSaving: 'Menyimpan...',
  btnSaveChanges: 'Simpan Perubahan',
  btnSaveFirestore: 'Simpan ke Firestore',
  apkModalTitle: 'Pengaturan Update APK (Firebase)',
  apkModalSub: (ver, code) => `Dokumen app_config/version_info · Versi saat ini: v${ver} (#${code})`,
  apkModalLoading: 'Memuat konfigurasi versi...',
  apkLatestVerLabel: 'latest_version (cth: 1.0.1)',
  apkVerCodeLabel: 'version_code (cth: 2)',
  apkUrlLabel: 'apk_download_url (Link .apk)',
  apkNotesLabel: 'release_notes (Catatan rilis)',
  apkNotesPlaceholder: '- Perbaikan sinkronisasi data\n- Peningkatan performa',
  apkForceLabel: 'force_update (Update Wajib)',
  apkForceDesc: 'Jika aktif, pengguna wajib update ke versi terbaru.',
};

const EN_DEV: DeveloperPortalCopy = {
  ...ID_DEV,
  tabs: {
    pelanggan: 'Registered Stores',
    tagihan: 'Service Fees',
    kategori: 'Business Categories',
    iklan: 'App Ads',
    hapus: 'Delete Store',
  },
  backToHome: 'Back to Home',
  gateTitle: 'Duluin Developer Access',
  gateSubtitle: 'Sign in to manage registered stores, business categories, app ads, and APK updates.',
  gatePassLabel: 'Developer Password',
  gatePassPlaceholder: 'Enter developer password...',
  verifying: 'Verifying...',
  openDevPanelBtn: 'Open Developer Panel',
  panelTitle: 'Duluin Developer Panel',
  panelSubtitle: 'Manage stores, business categories, targeted app ads, and APK versions.',
  btnApkLabel: 'APK Update',
  btnBackupLabel: 'Backup Data',
  btnRestoreLabel: 'Restore Backup',
  btnHomeLabel: 'Home',
  btnLogoutDev: 'Sign Out',
  offlineBadge: 'Offline Mode',
  errEnterDevPass: 'Enter developer password.',
  errWrongDevPass: 'Incorrect developer password.',
  errLoginFailed: 'Sign in failed.',
  errSessionExpired: 'Developer session expired.',
  okBackupExported: 'Developer backup file downloaded.',
  errBackupExport: 'Failed to export backup.',
  okBackupRestored: (storesCount, mediaCount) =>
    `Restored ${storesCount} stores and ${mediaCount} ad assets.`,
  errBackupRestore: 'Failed to restore backup.',
  btnDeleting: 'Deleting...',
  btnConfirmDelete: 'Yes, Delete Permanently',
  btnCancel: 'Cancel',
  btnSaving: 'Saving...',
  btnSaveChanges: 'Save Changes',
  btnSaveFirestore: 'Save to Firestore',
};

export const DEVELOPER_PORTAL_COPY: Record<AppLanguage, DeveloperPortalCopy> = {
  id: ID_DEV,
  zh: EN_DEV,
  en: EN_DEV,
  pt: EN_DEV,
  ms: ID_DEV,
};
