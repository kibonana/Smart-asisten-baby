import type { AppLanguage } from '../types';

export interface StaffPortalCopy {
  otherBrand: string;
  standardVariant: string;
  errSessionExpired: string;
  errLoadProducts: string;
  errUidPassRequired: string;
  errStoreInactive: string;
  errInvalidCreds: string;
  errOfflineLogin: string;
  errLoginFailed: string;
  errOwnerUidPassRequired: string;
  errOwnerInvalid: string;
  errOwnerOfflineMismatch: string;
  errOwnerVerifyFailed: string;
  errUploadImg: string;
  errSaveNeedName: string;
  okProductUpdated: (name: string) => string;
  okProductAdded: (name: string) => string;
  errSaveProduct: string;
  errProductNotFoundDevice: string;
  okInventoryUpdated: (name: string, price: string, qty: number) => string;
  errInventoryFailed: string;
  errProductNotFound: string;
  okProductDeleted: (name: string) => string;
  errDeleteProduct: string;
  okBackupExported: (storeName: string) => string;
  errBackupExport: string;
  okBackupImported: (products: number) => string;
  errBackupImport: string;
  errStaffPassMin: string;
  errStaffPassMismatch: string;
  okStaffPassUpdated: string;
  errStaffPassSave: string;
  okBgSaved: string;
  errBgProcess: string;
  okBgReset: string;
  backToHome: string;
  loginTitle: string;
  loginSubtitle: string;
  loginUidLabel: string;
  loginUidPlaceholder: string;
  loginPassLabel: string;
  loginPassPlaceholder: string;
  togglePassAria: string;
  verifying: string;
  signInBtn: string;
  staffPrefix: string;
  ownerPrefix: string;
  tabProducts: (count: number) => string;
  tabInventory: string;
  tabOrders: (count: number) => string;
  tabHistory: (count: number) => string;
  tabOwner: string;
  tabBackground: string;
  logoutToHome: string;
  localStorageTitle: (storeName: string) => string;
  localStorageDesc: (products: number, orders: number) => string;
  saveBackup: string;
  restoreBackup: string;
  searchProductsPlaceholder: string;
  addProductBtn: string;
  uploadExcelBtn: string;
  loadingProducts: string;
  emptyProductsTitle: string;
  emptyProductsDesc: string;
  stockLabel: (qty: number) => string;
  editBtn: string;
  deleteBtn: string;
  inventoryTitle: string;
  inventorySubtitle: string;
  searchInventoryPlaceholder: string;
  thBrandProduct: string;
  thNormalPrice: string;
  thDiscount: string;
  thFinalPrice: string;
  thStock: string;
  thAction: string;
  discNone: string;
  savingBtn: string;
  saveBtn: string;
  ownerActiveBanner: (storeName: string) => string;
  lockOwnerBtn: string;
  editStaffPassTitle: string;
  editStaffPassDesc: string;
  newStaffPassLabel: string;
  min4CharsPlaceholder: string;
  confirmStaffPassLabel: string;
  repeatPassPlaceholder: string;
  saveStaffPassBtn: string;
  ownerUnlockTitle: string;
  ownerUnlockSubtitle: string;
  ownerUidLabel: string;
  ownerUidPlaceholder: string;
  ownerPassLabel: string;
  ownerPassPlaceholder: string;
  openOwnerBtn: string;
  bgTitle: string;
  bgSubtitle: string;
  processingBtn: string;
  uploadBgBtn: string;
  resetDefaultBtn: string;
  bgPreviewTitle: string;
  bgCustomAlt: string;
  bgCustomActive: string;
  bgCustomDesc: string;
  bgDefaultActive: string;
  bgDefaultDesc: string;
  modalEditTitle: string;
  modalAddTitle: string;
  modalSubtitle: string;
  step1PhotoTitle: string;
  step1PhotoDesc: string;
  photoPrimaryLabel: string;
  photoFrontLabel: string;
  photoBackLabel: string;
  chooseUploadImg: string;
  replaceImg: string;
  uploadImg: string;
  altPrimary: string;
  altFront: string;
  altBack: string;
  step2IdentityTitle: string;
  selectBrandLabel: string;
  chooseBrandOpt: string;
  addNewBrandOpt: string;
  chooseFromListBtn: string;
  newBrandPlaceholder: string;
  categoryLabel: string;
  productNameLabel: string;
  productNamePlaceholder: string;
  variantLabel: string;
  variantPlaceholder: string;
  sizeVolumeLabel: string;
  sizeVolumePlaceholder: string;
  barcodeLabel: string;
  barcodePlaceholder: string;
  step3PriceTitle: string;
  normalPriceLabel: string;
  promoTypeLabel: string;
  promoNone: string;
  promoPercent: string;
  promoNominal: string;
  discPercentValueLabel: string;
  discNominalValueLabel: string;
  discPercentPlaceholder: string;
  discNominalPlaceholder: string;
  stockQtyLabel: string;
  finalConsumerPriceLabel: string;
  discountCutLabel: (amount: string) => string;
  step4DetailsTitle: string;
  compositionLabel: string;
  compositionPlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  specsLabel: string;
  benefitsLabel: string;
  usageLabel: string;
  cancelBtn: string;
  saveProductBtn: string;
  deleteModalTitle: string;
  deleteModalDesc: (name: string, brand: string) => string;
  deletingBtn: string;
  confirmDeleteBtn: string;
}

const ID_COPY: StaffPortalCopy = {
  otherBrand: 'Umum',
  standardVariant: 'Standar',
  errSessionExpired: 'Sesi pegawai berakhir. Silakan masuk kembali.',
  errLoadProducts: 'Gagal memuat data produk.',
  errUidPassRequired: 'User ID dan password wajib diisi.',
  errStoreInactive: 'Akun toko sedang dinonaktifkan sementara oleh Pengembang.',
  errInvalidCreds: 'User ID atau password tidak sesuai.',
  errOfflineLogin: 'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.',
  errLoginFailed: 'Gagal masuk.',
  errOwnerUidPassRequired: 'User ID dan Password Menu Owner wajib diisi.',
  errOwnerInvalid: 'User ID atau Password Owner salah.',
  errOwnerOfflineMismatch: 'User ID atau Password Menu Owner tidak sesuai dengan data toko tersimpan.',
  errOwnerVerifyFailed: 'Gagal memverifikasi akses Menu Owner.',
  errUploadImg: 'Gagal mengunggah gambar.',
  errSaveNeedName: 'Nama produk wajib diisi.',
  okProductUpdated: (name) => `Produk "${name}" berhasil diperbarui.`,
  okProductAdded: (name) => `Produk baru "${name}" berhasil disimpan.`,
  errSaveProduct: 'Gagal menyimpan produk.',
  errProductNotFoundDevice: 'Produk tidak ditemukan di penyimpanan perangkat.',
  okInventoryUpdated: (name, price, qty) => `Harga & stok "${name}" disimpan (${price} · Stok ${qty}).`,
  errInventoryFailed: 'Gagal menyimpan perubahan stok/harga.',
  errProductNotFound: 'Produk tidak ditemukan.',
  okProductDeleted: (name) => `Produk "${name}" dihapus dari toko.`,
  errDeleteProduct: 'Gagal menghapus produk.',
  okBackupExported: (storeName) => `File backup data toko "${storeName}" berhasil diunduh.`,
  errBackupExport: 'Gagal mengekspor file backup.',
  okBackupImported: (products) => `Backup berhasil dipulihkan (${products} produk tersimpan).`,
  errBackupImport: 'Gagal membaca file backup.',
  errStaffPassMin: 'Password baru pegawai minimal 4 karakter.',
  errStaffPassMismatch: 'Konfirmasi password tidak cocok dengan password baru.',
  okStaffPassUpdated: 'Password login Pegawai Toko berhasil diperbarui!',
  errStaffPassSave: 'Gagal mengubah password pegawai.',
  okBgSaved: 'Background toko berhasil disimpan!',
  errBgProcess: 'Gagal memproses gambar background.',
  okBgReset: 'Background dikembalikan ke tema standar Duluin.',
  backToHome: 'Kembali ke Beranda',
  loginTitle: 'Panel Pegawai & Owner Toko',
  loginSubtitle: 'Masuk dengan User ID Pegawai Toko atau Owner Toko',
  loginUidLabel: 'User ID (Pegawai / Owner)',
  loginUidPlaceholder: 'Masukkan User ID',
  loginPassLabel: 'Password',
  loginPassPlaceholder: 'Masukkan Password',
  togglePassAria: 'Tampilkan atau sembunyikan password',
  verifying: 'Memverifikasi...',
  signInBtn: 'Masuk',
  staffPrefix: 'Kasir:',
  ownerPrefix: 'Owner:',
  tabProducts: (count) => `Katalog (${count})`,
  tabInventory: 'Harga & Diskon',
  tabOrders: (count) => `Orderan (${count})`,
  tabHistory: (count) => `Riwayat (${count})`,
  tabOwner: 'Menu Owner',
  tabBackground: 'Tema Toko',
  logoutToHome: 'Keluar',
  localStorageTitle: (storeName) => `Backup Data Toko · ${storeName}`,
  localStorageDesc: (products, orders) =>
    `Semua produk, stok, harga & riwayat orderan tersimpan aman (${products} produk · ${orders} transaksi).`,
  saveBackup: 'Simpan Backup',
  restoreBackup: 'Pulihkan Backup',
  searchProductsPlaceholder: 'Cari nama barang, merek, atau kode barang...',
  addProductBtn: '+ Input Manual',
  uploadExcelBtn: 'Upload File Excel',
  loadingProducts: 'Memuat daftar produk...',
  emptyProductsTitle: 'Belum ada produk di daftar ini',
  emptyProductsDesc: 'Klik "+ Input Manual" atau "Upload File Excel" untuk mengisi katalog toko.',
  stockLabel: (qty) => `· Stok ${qty}`,
  editBtn: 'Ubah',
  deleteBtn: 'Hapus',
  inventoryTitle: 'Atur Harga, Diskon & Stok',
  inventorySubtitle: 'Ubah harga jual, diskon (% atau Rp), dan jumlah stok barang langsung di tabel ini.',
  searchInventoryPlaceholder: 'Cari produk / kode barang...',
  thBrandProduct: 'Merek & Nama Barang',
  thNormalPrice: 'Harga Normal (Rp)',
  thDiscount: 'Diskon (% / Rp)',
  thFinalPrice: 'Harga Akhir',
  thStock: 'Stok',
  thAction: 'Aksi',
  discNone: 'Tanpa',
  savingBtn: 'Menyimpan...',
  saveBtn: 'Simpan',
  ownerActiveBanner: (storeName) => `Akses Owner Aktif · Mengelola ${storeName}`,
  lockOwnerBtn: 'Kunci Menu Owner',
  editStaffPassTitle: 'Edit Password Login Pegawai Utama',
  editStaffPassDesc: 'Khusus Owner: perbarui password login untuk User ID Pegawai {uid}.',
  newStaffPassLabel: 'Password Baru Pegawai',
  min4CharsPlaceholder: 'Minimal 4 karakter',
  confirmStaffPassLabel: 'Ulangi Password Baru',
  repeatPassPlaceholder: 'Ketik ulang password baru',
  saveStaffPassBtn: 'Simpan Password Pegawai',
  ownerUnlockTitle: 'Verifikasi Akun Owner Toko',
  ownerUnlockSubtitle: 'Masukkan User ID dan Password Owner untuk mengelola cabang, akun pegawai, rekening pembayaran, dan laporan toko.',
  ownerUidLabel: 'User ID Owner',
  ownerUidPlaceholder: 'Masukkan User ID Owner',
  ownerPassLabel: 'Password Owner',
  ownerPassPlaceholder: 'Masukkan Password Owner',
  openOwnerBtn: 'Buka Menu Owner',
  bgTitle: 'Tampilan Latar Aplikasi Toko',
  bgSubtitle: 'Unggah gambar latar khusus toko Anda atau gunakan tema bawaan Duluin yang bersih.',
  processingBtn: 'Memproses...',
  uploadBgBtn: 'Upload Gambar Background',
  resetDefaultBtn: 'Reset Standar',
  bgPreviewTitle: 'Pratinjau Background Saat Ini',
  bgCustomAlt: 'Background kustom toko',
  bgCustomActive: 'Background Kustom Aktif',
  bgCustomDesc: 'Background pilihan Anda sedang aktif untuk halaman toko ini.',
  bgDefaultActive: 'Tema Standar Duluin Aktif',
  bgDefaultDesc: 'Belum ada gambar background kustom. Unggah foto desain toko Anda jika diperlukan.',
  modalEditTitle: 'Ubah Data Barang',
  modalAddTitle: 'Input Manual Barang Baru',
  modalSubtitle: 'Lengkapi foto, merek, kategori, harga, dan keterangan barang toko Anda.',
  step1PhotoTitle: '1. Foto Produk (Opsional)',
  step1PhotoDesc: 'Unggah foto produk agar tampil jelas di katalog konsumen.',
  photoPrimaryLabel: 'Foto Utama',
  photoFrontLabel: 'Foto Kemasan Depan',
  photoBackLabel: 'Foto Kemasan Belakang',
  chooseUploadImg: 'Pilih Gambar',
  replaceImg: 'Ganti Gambar',
  uploadImg: 'Upload Gambar',
  altPrimary: 'Utama',
  altFront: 'Depan',
  altBack: 'Belakang',
  step2IdentityTitle: '2. Identitas & Kategori Barang',
  selectBrandLabel: 'Merek / Brand',
  chooseBrandOpt: 'Pilih Merek...',
  addNewBrandOpt: '+ Merek Baru',
  chooseFromListBtn: 'Pilih Daftar',
  newBrandPlaceholder: 'Ketik nama merek baru...',
  categoryLabel: 'Kategori Barang *',
  productNameLabel: 'Nama Barang *',
  productNamePlaceholder: 'Contoh: Beras Premium 5kg / Teh Botol 450ml',
  variantLabel: 'Varian / Ukuran',
  variantPlaceholder: 'Contoh: Original / 5kg',
  sizeVolumeLabel: 'Isi / Kemasan',
  sizeVolumePlaceholder: 'Contoh: 5kg / 450ml / 1 pack',
  barcodeLabel: 'Kode Barang / Barcode (Opsional)',
  barcodePlaceholder: 'Ketik atau scan kode barang',
  step3PriceTitle: '3. Harga, Diskon & Stok',
  normalPriceLabel: 'Harga Jual (Rp) *',
  promoTypeLabel: 'Jenis Diskon',
  promoNone: 'Tanpa Diskon',
  promoPercent: 'Persen (%)',
  promoNominal: 'Nominal (Rp)',
  discPercentValueLabel: 'Diskon (%)',
  discNominalValueLabel: 'Potongan (Rp)',
  discPercentPlaceholder: '10',
  discNominalPlaceholder: '5000',
  stockQtyLabel: 'Stok Tersedia *',
  finalConsumerPriceLabel: 'Harga Akhir ke Konsumen',
  discountCutLabel: (amount) => `Potongan ${amount}`,
  step4DetailsTitle: '4. Informasi Tambahan (Opsional)',
  compositionLabel: 'Bahan / Komposisi',
  compositionPlaceholder: 'Opsional: keterangan bahan produk...',
  descriptionLabel: 'Deskripsi Singkat',
  descriptionPlaceholder: 'Opsional: catatan atau detail produk...',
  specsLabel: 'Spesifikasi',
  benefitsLabel: 'Keunggulan Produk',
  usageLabel: 'Petunjuk Penggunaan / Penyimpanan',
  cancelBtn: 'Batal',
  saveProductBtn: 'Simpan Barang',
  deleteModalTitle: 'Hapus Barang Ini?',
  deleteModalDesc: (name, brand) => `Barang ${name} (${brand}) akan dihapus dari katalog toko ini.`,
  deletingBtn: 'Menghapus...',
  confirmDeleteBtn: 'Ya, Hapus',
};

const EN_COPY: StaffPortalCopy = {
  ...ID_COPY,
  otherBrand: 'General',
  standardVariant: 'Standard',
  errSessionExpired: 'Staff session expired. Please sign in again.',
  errLoadProducts: 'Failed to load products.',
  errUidPassRequired: 'User ID and password are required.',
  errStoreInactive: 'This store account is temporarily disabled by the Developer.',
  errInvalidCreds: 'Incorrect User ID or password.',
  errOfflineLogin: 'Offline sign in failed. Check your User ID & Password.',
  errLoginFailed: 'Sign in failed.',
  errOwnerUidPassRequired: 'Owner User ID and Password are required.',
  errOwnerInvalid: 'Incorrect Owner User ID or Password.',
  errOwnerOfflineMismatch: 'Owner credentials do not match the saved store data.',
  errOwnerVerifyFailed: 'Failed to verify Owner access.',
  errSaveNeedName: 'Product name is required.',
  okProductUpdated: (name) => `Product "${name}" updated.`,
  okProductAdded: (name) => `New product "${name}" saved.`,
  errSaveProduct: 'Failed to save product.',
  okInventoryUpdated: (name, price, qty) => `Price & stock for "${name}" saved (${price} · Stock ${qty}).`,
  okProductDeleted: (name) => `Product "${name}" removed from store.`,
  errDeleteProduct: 'Failed to delete product.',
  okBackupExported: (storeName) => `Backup file for "${storeName}" downloaded.`,
  okBackupImported: (products) => `Backup restored (${products} products saved).`,
  errStaffPassMin: 'New password must be at least 4 characters.',
  errStaffPassMismatch: 'Confirmation password does not match.',
  okStaffPassUpdated: 'Staff login password updated!',
  okBgSaved: 'Store background saved!',
  okBgReset: 'Background reset to Duluin default.',
  backToHome: 'Back to Home',
  loginTitle: 'Store Staff & Owner Portal',
  loginSubtitle: 'Sign in with your Store Staff or Owner User ID',
  loginUidLabel: 'User ID (Staff / Owner)',
  loginUidPlaceholder: 'Enter User ID',
  loginPassLabel: 'Password',
  loginPassPlaceholder: 'Enter Password',
  verifying: 'Verifying...',
  signInBtn: 'Sign In',
  staffPrefix: 'Staff:',
  ownerPrefix: 'Owner:',
  tabProducts: (count) => `Catalog (${count})`,
  tabInventory: 'Prices & Discounts',
  tabOrders: (count) => `Orders (${count})`,
  tabHistory: (count) => `History (${count})`,
  tabOwner: 'Owner Menu',
  tabBackground: 'Store Theme',
  logoutToHome: 'Sign Out',
  localStorageTitle: (storeName) => `Store Backup · ${storeName}`,
  localStorageDesc: (products, orders) =>
    `All products, prices, stock, and order history stored safely (${products} items · ${orders} orders).`,
  saveBackup: 'Save Backup',
  restoreBackup: 'Restore Backup',
  searchProductsPlaceholder: 'Search item name, brand, or code...',
  addProductBtn: '+ Manual Input',
  uploadExcelBtn: 'Upload Excel File',
  loadingProducts: 'Loading products...',
  emptyProductsTitle: 'No products found',
  emptyProductsDesc: 'Tap "+ Manual Input" or "Upload Excel File" to add store items.',
  stockLabel: (qty) => `· Stock ${qty}`,
  editBtn: 'Edit',
  deleteBtn: 'Delete',
  inventoryTitle: 'Manage Prices, Discounts & Stock',
  inventorySubtitle: 'Update selling price, discounts (% or Rp), and stock directly in this table.',
  searchInventoryPlaceholder: 'Search product / code...',
  thBrandProduct: 'Brand & Product',
  thNormalPrice: 'Regular Price (Rp)',
  thDiscount: 'Discount (% / Rp)',
  thFinalPrice: 'Final Price',
  thStock: 'Stock',
  thAction: 'Action',
  discNone: 'None',
  savingBtn: 'Saving...',
  saveBtn: 'Save',
  ownerActiveBanner: (storeName) => `Owner Mode Active · Managing ${storeName}`,
  lockOwnerBtn: 'Lock Owner Menu',
  editStaffPassTitle: 'Edit Primary Staff Password',
  editStaffPassDesc: 'Owner only: update login password for Staff ID {uid}.',
  newStaffPassLabel: 'New Staff Password',
  min4CharsPlaceholder: 'Minimum 4 chars',
  confirmStaffPassLabel: 'Repeat New Password',
  repeatPassPlaceholder: 'Retype new password',
  saveStaffPassBtn: 'Save Staff Password',
  ownerUnlockTitle: 'Verify Store Owner Account',
  ownerUnlockSubtitle: 'Enter Owner User ID and Password to manage branches, staff accounts, payment settings, and reports.',
  ownerUidLabel: 'Owner User ID',
  ownerUidPlaceholder: 'Enter Owner User ID',
  ownerPassLabel: 'Owner Password',
  ownerPassPlaceholder: 'Enter Owner Password',
  openOwnerBtn: 'Open Owner Menu',
  bgTitle: 'Store Appearance',
  bgSubtitle: 'Upload a custom background for your store or use the clean Duluin theme.',
  uploadBgBtn: 'Upload Background',
  resetDefaultBtn: 'Reset Default',
  cancelBtn: 'Cancel',
  saveProductBtn: 'Save Item',
  deleteModalTitle: 'Delete This Item?',
  confirmDeleteBtn: 'Yes, Delete',
};

export const STAFF_PORTAL_COPY: Record<AppLanguage, StaffPortalCopy> = {
  id: ID_COPY,
  zh: EN_COPY,
  en: EN_COPY,
  pt: EN_COPY,
  ms: ID_COPY,
};
