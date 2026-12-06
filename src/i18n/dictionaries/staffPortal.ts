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
  errAiOfflineMode: string;
  errAiDeviceOffline: string;
  errAiNeedNameOrPhoto: string;
  errAiFailed: string;
  okAiDone: (sec: string) => string;
  errAiTimeout: string;
  errAiRun: string;
  errUploadImg: string;
  errQuickAiOffline: string;
  errQuickAiRead: string;
  okQuickAiUpdated: (name: string) => string;
  errQuickAiTimeout: string;
  errQuickAiFailed: string;
  errTierNeedName: string;
  errTierFailed: string;
  okTierClassified: (tierLabel: string) => string;
  errTierRun: string;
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
  okBackupImported: (products: number, ads: number) => string;
  errBackupImport: string;
  errStaffPassMin: string;
  errStaffPassMismatch: string;
  errStaffPassTrial: string;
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
  featuresTitle: string;
  feat1: string;
  feat2: string;
  feat3: string;
  feat4: string;
  feat5: string;
  feat6: string;
  filterTitle: string;
  resetAllFilters: string;
  step1Brand: string;
  allBrands: (count: number) => string;
  step2Category: string;
  forBrand: (brand: string) => string;
  allBrandsParen: string;
  allCategories: string;
  staffPrefix: string;
  ownerPrefix: string;
  planActiveUntil: (dateStr: string) => string;
  storeAdActiveUntil: (dateStr: string) => string;
  tabProducts: (count: number) => string;
  tabInventory: string;
  tabOrders: (count: number) => string;
  tabPriority: (count: number) => string;
  tabHistory: (count: number) => string;
  tabOwner: string;
  tabAds: string;
  tabBackground: string;
  logoutToHome: string;
  trialPriorityLocked: string;
  localStorageTitle: (storeName: string) => string;
  localStorageDesc: (products: number, ads: number, banners: number, orders: number) => string;
  saveBackup: string;
  restoreBackup: string;
  searchProductsPlaceholder: string;
  addProductBtn: string;
  loadingProducts: string;
  emptyProductsTitle: string;
  emptyProductsDesc: string;
  stockLabel: (qty: number) => string;
  processingPhotoAi: string;
  replacePhotoAi: string;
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
  trialFixedCredsNote: string;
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
  adsManagerTitle: string;
  adsManagerSubtitle: string;
  bgTitle: string;
  bgSubtitle: string;
  processingBtn: string;
  uploadBgBtn: string;
  resetDefaultBtn: string;
  bgPreviewTitle: string;
  bgCustomAlt: string;
  bgCustomActive: string;
  bgCustomDesc: string;
  bgHolidayActive: (name: string) => string;
  bgDefaultActive: string;
  bgHolidayDesc: string;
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
  brandCatGroup: (brand: string) => string;
  otherCatGroup: string;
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
  tierLabel: string;
  tierAuto: string;
  tierGold: string;
  tierPlatinum: string;
  tierPremium: string;
  checkTierBtn: string;
  step4AiTitle: string;
  step4AiDescPre: string;
  step4AiDescStrong: string;
  step4AiDescPost: string;
  aiFillingBtn: string;
  aiHelperBtn: string;
  compositionLabel: string;
  compositionPlaceholder: string;
  ageLabel: string;
  agePlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  specsLabel: string;
  benefitsLabel: string;
  usageLabel: string;
  sourceLabel: string;
  sourcePlaceholder: string;
  cancelBtn: string;
  saveProductBtn: string;
  deleteModalTitle: string;
  deleteModalDesc: (name: string, brand: string) => string;
  deletingBtn: string;
  confirmDeleteBtn: string;
}

export const STAFF_PORTAL_COPY: Record<AppLanguage, StaffPortalCopy> = {
  id: {
    otherBrand: 'Lainnya',
    standardVariant: 'Standar',
    errSessionExpired: 'Sesi pegawai berakhir. Silakan masuk kembali.',
    errLoadProducts: 'Gagal memuat data produk.',
    errUidPassRequired: 'User ID dan password wajib diisi.',
    errStoreInactive: 'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.',
    errInvalidCreds: 'User ID atau password tidak sesuai.',
    errOfflineLogin: 'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.',
    errLoginFailed: 'Gagal masuk.',
    errOwnerUidPassRequired: 'User ID dan Password Menu Owner wajib diisi.',
    errOwnerInvalid: 'User ID atau Password Owner salah.',
    errOwnerOfflineMismatch:
      'User ID atau Password Menu Owner tidak sesuai dengan data toko tersimpan.',
    errOwnerVerifyFailed: 'Gagal memverifikasi akses Menu Owner.',
    errAiOfflineMode:
      'Mode offline aktif. Hubungkan internet untuk menggunakan Bantuan AI otomatis.',
    errAiDeviceOffline: 'Perangkat sedang offline. Sambungkan internet untuk memakai Bantuan AI.',
    errAiNeedNameOrPhoto:
      'Isi Nama Produk atau unggah Foto Produk terlebih dahulu sebelum klik Bantuan AI.',
    errAiFailed: 'Gagal menjalankan Bantuan AI.',
    okAiDone: (sec) =>
      `Bantuan AI selesai dalam ${sec} detik! Keterangan, Anjuran Usia, Bahan-Bahan Produk & Tier Harga sudah diisi otomatis.`,
    errAiTimeout: 'Koneksi ke AI melebihi batas waktu. Coba tekan tombol Bantuan AI sekali lagi.',
    errAiRun: 'Gagal menjalankan Bantuan AI.',
    errUploadImg: 'Gagal mengunggah gambar.',
    errQuickAiOffline: 'Ganti Foto Auto AI membutuhkan koneksi internet untuk analisis AI.',
    errQuickAiRead: 'Foto produk gagal dibaca AI.',
    okQuickAiUpdated: (name) =>
      `Foto produk "${name}" berhasil diganti dan diperbarui AI secara otomatis.`,
    errQuickAiTimeout: 'Proses Foto AI terlalu lama. Coba ulangi beberapa saat lagi.',
    errQuickAiFailed: 'Gagal mengganti foto produk.',
    errTierNeedName: 'Isi Nama Produk dan Harga Toko terlebih dahulu.',
    errTierFailed: 'Gagal mengklasifikasi tier harga.',
    okTierClassified: (tierLabel) => `Tier harga diklasifikasikan otomatis sebagai ${tierLabel}.`,
    errTierRun: 'Gagal memproses klasifikasi AI.',
    errSaveNeedName: 'Nama produk wajib diisi.',
    okProductUpdated: (name) => `Produk "${name}" berhasil diperbarui dan tersimpan di perangkat ini.`,
    okProductAdded: (name) => `Produk baru "${name}" berhasil disimpan di perangkat ini.`,
    errSaveProduct: 'Gagal menyimpan produk.',
    errProductNotFoundDevice: 'Produk tidak ditemukan di penyimpanan perangkat.',
    okInventoryUpdated: (name, price, qty) =>
      `Harga & stok "${name}" disimpan (${price} · Stok ${qty}).`,
    errInventoryFailed: 'Gagal menyimpan perubahan stok/harga.',
    errProductNotFound: 'Produk tidak ditemukan.',
    okProductDeleted: (name) => `Produk "${name}" dihapus permanen dari penyimpanan perangkat.`,
    errDeleteProduct: 'Gagal menghapus produk.',
    okBackupExported: (storeName) =>
      `File backup seluruh data toko "${storeName}" berhasil diunduh.`,
    errBackupExport: 'Gagal mengekspor file backup.',
    okBackupImported: (products, ads) =>
      `Backup berhasil dipulihkan (${products} produk & ${ads} media iklan tersimpan di perangkat).`,
    errBackupImport: 'Gagal membaca file backup.',
    errStaffPassMin: 'Password baru pegawai minimal 4 karakter.',
    errStaffPassMismatch: 'Konfirmasi password tidak cocok dengan password baru.',
    errStaffPassTrial: 'Password akun Trial tidak dapat diubah.',
    okStaffPassUpdated:
      'Password login Pegawai Toko berhasil diperbarui! Pegawai dapat langsung masuk menggunakan password baru.',
    errStaffPassSave: 'Gagal mengubah password pegawai.',
    okBgSaved:
      'Background kustom berhasil disimpan! Semua halaman toko kini menampilkan background pilihan Anda.',
    errBgProcess: 'Gagal memproses gambar background.',
    okBgReset: 'Background dikembalikan ke tema default pastel otomatis.',
    backToHome: 'Kembali ke Halaman Utama',
    loginTitle: 'Panel Pegawai & Owner Toko',
    loginSubtitle: 'Masuk dengan User ID Pegawai Toko atau User ID Menu Owner',
    loginUidLabel: 'User ID (Pegawai Toko / Menu Owner)',
    loginUidPlaceholder: 'Masukkan User ID',
    loginPassLabel: 'Password',
    loginPassPlaceholder: 'Masukkan Password',
    togglePassAria: 'Tampilkan atau sembunyikan password',
    verifying: 'Memverifikasi...',
    signInBtn: 'Masuk',
    featuresTitle: 'Fitur Pengelolaan Toko:',
    feat1: 'Upload Foto Auto AI',
    feat2: 'Harga & Diskon',
    feat3: 'Update Stok',
    feat4: 'Brand & Kategori',
    feat5: 'Iklan Berbayar',
    feat6: 'Menu Owner',
    filterTitle: 'Filter Terstruktur: Pilih Brand lalu Kategori Produk',
    resetAllFilters: 'Reset Semua Filter',
    step1Brand: '1. Pilih Nama Brand',
    allBrands: (count) => `Semua Brand (${count})`,
    step2Category: '2. Pilih Kategori Produk',
    forBrand: (brand) => `untuk Brand "${brand}"`,
    allBrandsParen: '(Semua Brand)',
    allCategories: 'Semua Kategori',
    staffPrefix: 'Pegawai:',
    ownerPrefix: 'Owner:',
    planActiveUntil: (dateStr) => `Paket aktif s/d ${dateStr}`,
    storeAdActiveUntil: (dateStr) => `Iklan Toko Aktif s/d ${dateStr}`,
    tabProducts: (count) => `Kelola Produk (${count})`,
    tabInventory: 'Harga, Diskon & Stok',
    tabOrders: (count) => `Orderan Masuk (${count})`,
    tabPriority: (count) => `Orderan Prioritas (${count})`,
    tabHistory: (count) => `History Orderan (${count})`,
    tabOwner: 'Menu Owner',
    tabAds: 'Iklan Berbayar',
    tabBackground: 'Customize Background',
    logoutToHome: 'Keluar ke Beranda',
    trialPriorityLocked: 'Fitur Orderan Prioritas terkunci pada mode Trial Account.',
    localStorageTitle: (storeName) => `Penyimpanan Lokal Perangkat · ${storeName}`,
    localStorageDesc: (products, ads, banners, orders) =>
      `Semua produk, foto, harga, diskon, stok, laporan & iklan toko tersimpan di perangkat ini (${products} produk · ${ads} video · ${banners} banner · ${orders} riwayat transaksi).`,
    saveBackup: 'Simpan Backup',
    restoreBackup: 'Pulihkan Backup',
    searchProductsPlaceholder: 'Cari nama produk, merek, kategori, atau barcode...',
    addProductBtn: 'Tambah Produk Baru (Upload Foto Auto AI)',
    loadingProducts: 'Memuat data produk...',
    emptyProductsTitle: 'Belum ada produk pada filter ini',
    emptyProductsDesc:
      'Klik "Tambah Produk Baru" untuk menambahkan produk atau ubah pilihan filter Brand & Kategori.',
    stockLabel: (qty) => `· Stok ${qty}`,
    processingPhotoAi: 'Memproses Foto AI...',
    replacePhotoAi: 'Ganti Foto (Auto AI)',
    editBtn: 'Edit',
    deleteBtn: 'Hapus',
    inventoryTitle: 'Kelola Harga, Diskon & Stok Toko',
    inventorySubtitle:
      'Atur harga normal, potongan diskon (% atau nominal Rp), dan jumlah stok langsung di sini.',
    searchInventoryPlaceholder: 'Cari produk...',
    thBrandProduct: 'Brand & Produk',
    thNormalPrice: 'Harga Normal (Rp)',
    thDiscount: 'Diskon (% / Rp)',
    thFinalPrice: 'Harga Akhir',
    thStock: 'Stok',
    thAction: 'Aksi',
    discNone: 'Tanpa',
    savingBtn: 'Menyimpan...',
    saveBtn: 'Simpan',
    ownerActiveBanner: (storeName) =>
      `Akses Menu Owner Aktif · Menampilkan laporan penjualan brand & performa toko ${storeName}.`,
    lockOwnerBtn: 'Kunci Menu Owner',
    editStaffPassTitle: 'Edit Password Login Pegawai Toko',
    editStaffPassDesc:
      'Khusus Owner: perbarui password login untuk akun Pegawai Toko (User ID: {uid}). Perubahan langsung aktif.',
    trialFixedCredsNote:
      'Akun Trial Account menggunakan kredensial tetap (Pegawai & Owner tidak dapat diubah).',
    newStaffPassLabel: 'Password Baru Pegawai Toko',
    min4CharsPlaceholder: 'Minimal 4 karakter',
    confirmStaffPassLabel: 'Ulangi Password Baru (Opsional)',
    repeatPassPlaceholder: 'Ketik ulang password baru',
    saveStaffPassBtn: 'Simpan Password Pegawai',
    ownerUnlockTitle: 'Verifikasi Akun Menu Owner',
    ownerUnlockSubtitle:
      'Masukkan User ID dan Password Menu Owner (bukan User ID Pegawai) untuk melihat laporan penjualan brand dan performa toko.',
    ownerUidLabel: 'User ID Menu Owner',
    ownerUidPlaceholder: 'Masukkan User ID Owner',
    ownerPassLabel: 'Password Menu Owner',
    ownerPassPlaceholder: 'Masukkan Password Owner',
    openOwnerBtn: 'Buka Menu Owner',
    adsManagerTitle: 'Menu Iklan Berbayar Toko (10 Video Maks. 3 Menit & 10 Banner Gambar)',
    adsManagerSubtitle:
      'Unggah hingga 10 video promosi bersuara otomatis dan 10 gambar banner untuk toko Anda. Gambar banner tampil otomatis di semua halaman menu konsumen.',
    bgTitle: 'Customize Background Aplikasi',
    bgSubtitle:
      'Ubah gambar latar belakang seluruh halaman toko Anda (Beranda, Katalog, Menu Pegawai, Owner). Gambar tersimpan di perangkat dan otomatis disinkronkan.',
    processingBtn: 'Memproses...',
    uploadBgBtn: 'Upload Gambar Background',
    resetDefaultBtn: 'Reset Default',
    bgPreviewTitle: 'Pratinjau Background Saat Ini',
    bgCustomAlt: 'Background kustom toko',
    bgCustomActive: 'Background Kustom Aktif',
    bgCustomDesc:
      'Latar belakang pilihan Anda aktif di semua halaman aplikasi toko ini. Klik "Reset Default" kapan saja untuk kembali ke tema pastel default.',
    bgHolidayActive: (name) => `Tema Hari Besar Otomatis: ${name}`,
    bgDefaultActive: 'Background Default Aktif (Pastel Langit & Mint)',
    bgHolidayDesc:
      'Tema hari besar otomatis aktif sesuai kalender. Unggah gambar di atas untuk mengganti background dengan desain toko Anda sendiri.',
    bgDefaultDesc:
      'Belum ada gambar background kustom. Unggah foto atau desain latar belakang toko Anda dengan tombol di atas.',
    modalEditTitle: 'Edit Data Produk',
    modalAddTitle: 'Tambah Produk Baru',
    modalSubtitle:
      'Upload Foto Produk -> Isi Brand, Nama, Harga & Promo -> Klik Bantuan AI untuk Keterangan, Anjuran Usia & Bahan-Bahan Produk.',
    step1PhotoTitle: '1. Upload Foto Produk (Auto AI saat pilih foto)',
    step1PhotoDesc:
      'Pilih foto kemasan produk agar AI otomatis membaca Brand & Nama Produk, lalu silakan cek atau sesuaikan harga, promo, dan stok.',
    photoPrimaryLabel: 'Foto Utama Produk *',
    photoFrontLabel: 'Kemasan Depan (Opsional)',
    photoBackLabel: 'Kemasan Belakang (Opsional)',
    chooseUploadImg: 'Pilih / Upload Gambar',
    replaceImg: 'Ganti Gambar',
    uploadImg: 'Upload Gambar',
    altPrimary: 'Utama',
    altFront: 'Depan',
    altBack: 'Belakang',
    step2IdentityTitle: '2. Identitas Brand, Kategori & Produk',
    selectBrandLabel: 'Pilih Brand *',
    chooseBrandOpt: 'Pilih Brand...',
    addNewBrandOpt: '+ Tambah Brand Baru',
    chooseFromListBtn: 'Pilih Daftar',
    newBrandPlaceholder: 'Ketik nama brand baru...',
    categoryLabel: 'Kategori Produk *',
    brandCatGroup: (brand) => `Kategori Produk Brand ${brand}`,
    otherCatGroup: 'Kategori Produk Lainnya',
    productNameLabel: 'Nama Produk *',
    productNamePlaceholder: 'Contoh: Lactogen 1 Gold 750g',
    variantLabel: 'Varian / Rasa',
    variantPlaceholder: 'Contoh: Plain / Vanila / S',
    sizeVolumeLabel: 'Ukuran / Kemasan / Isi',
    sizeVolumePlaceholder: 'Contoh: 750g / 200ml / 44 pcs',
    barcodeLabel: 'Kode Barcode (Opsional)',
    barcodePlaceholder: 'Scan / ketik barcode',
    step3PriceTitle: '3. Harga Toko, Promo Diskon & Stok',
    normalPriceLabel: 'Harga Normal Toko (Rp) *',
    promoTypeLabel: 'Jenis Promo Diskon',
    promoNone: 'Tanpa Promo',
    promoPercent: 'Persen (%)',
    promoNominal: 'Nominal (Rp)',
    discPercentValueLabel: 'Nilai Diskon (%)',
    discNominalValueLabel: 'Potongan Nominal (Rp)',
    discPercentPlaceholder: 'Contoh: 15',
    discNominalPlaceholder: 'Contoh: 15000',
    stockQtyLabel: 'Jumlah Stok Toko *',
    finalConsumerPriceLabel: 'Harga Akhir Tampil ke Konsumen',
    discountCutLabel: (amount) => `Potongan ${amount}`,
    tierLabel: 'Tier Harga Kompetitor (AI)',
    tierAuto: 'Otomatis',
    tierGold: 'Gold (Paling Murah / Ekonomis)',
    tierPlatinum: 'Platinum (Menengah)',
    tierPremium: 'Premium (Tertinggi / Flagship)',
    checkTierBtn: 'Cek Tier',
    step4AiTitle: '4. Keterangan Produk, Anjuran Pemakaian Usia & Bahan-Bahan Produk',
    step4AiDescPre: 'Klik tombol ',
    step4AiDescStrong: 'Bantuan AI',
    step4AiDescPost:
      ' agar AI otomatis mengisi keterangan produk, anjuran usia pakai, dan bahan-bahan produk (Brand, Nama Produk, Harga & Promo tidak diubah).',
    aiFillingBtn: 'AI Mengisi...',
    aiHelperBtn: 'Bantuan AI',
    compositionLabel: 'Bahan-Bahan Produk (Komposisi)',
    compositionPlaceholder: 'Diisi otomatis saat klik Bantuan AI...',
    ageLabel: 'Anjuran Pemakaian Usia',
    agePlaceholder: 'Contoh: Bayi 0-6 bulan / Anak 1-3 tahun',
    descriptionLabel: 'Keterangan / Deskripsi Produk',
    descriptionPlaceholder: 'Keterangan singkat produk...',
    specsLabel: 'Spesifikasi Produk',
    benefitsLabel: 'Manfaat Utama',
    usageLabel: 'Petunjuk Penggunaan',
    sourceLabel: 'Sumber Informasi',
    sourcePlaceholder: 'Kemasan Resmi / AI',
    cancelBtn: 'Batal',
    saveProductBtn: 'Simpan Produk',
    deleteModalTitle: 'Hapus Produk Ini?',
    deleteModalDesc: (name, brand) =>
      `Produk ${name} (${brand}) akan dihapus permanen dari katalog, spesifikasi, foto, dan stok toko.`,
    deletingBtn: 'Menghapus...',
    confirmDeleteBtn: 'Ya, Hapus',
  },
  zh: {
    otherBrand: '其他',
    standardVariant: '标准款',
    errSessionExpired: '员工会话已过期，请重新登录。',
    errLoadProducts: '加载商品数据失败。',
    errUidPassRequired: '请填写账号 ID 和密码。',
    errStoreInactive: '门店套餐未激活或已被开发者停用。',
    errInvalidCreds: '账号 ID 或密码不匹配。',
    errOfflineLogin: '离线登录失败，请检查您的账号 ID 与密码。',
    errLoginFailed: '登录失败。',
    errOwnerUidPassRequired: '请填写店主菜单账号 ID 和密码。',
    errOwnerInvalid: '店主账号 ID 或密码错误。',
    errOwnerOfflineMismatch: '店主账号 ID 或密码与本地保存的门店数据不匹配。',
    errOwnerVerifyFailed: '验证店主菜单权限失败。',
    errAiOfflineMode: '当前为离线模式，请联网后再使用 AI 自动助手。',
    errAiDeviceOffline: '设备处于离线状态，请连接网络后再使用 AI 助手。',
    errAiNeedNameOrPhoto: '请先填写商品名称或上传商品照片，再点击 AI 助手。',
    errAiFailed: '运行 AI 助手失败。',
    okAiDone: (sec) =>
      `AI 助手已在 ${sec} 秒内完成！商品说明、适用年龄建议、成分表与价格档位已自动填充。`,
    errAiTimeout: '连接 AI 超时，请再点击一次 AI 助手按钮重试。',
    errAiRun: '运行 AI 助手失败。',
    errUploadImg: '上传图片失败。',
    errQuickAiOffline: 'AI 一键换图需要联网进行智能识别。',
    errQuickAiRead: 'AI 无法识别该商品照片。',
    okQuickAiUpdated: (name) => `商品“${name}”的照片已更换并由 AI 自动更新。`,
    errQuickAiTimeout: 'AI 图片处理超时，请稍后重试。',
    errQuickAiFailed: '更换商品照片失败。',
    errTierNeedName: '请先填写商品名称和门店售价。',
    errTierFailed: '价格档位分类失败。',
    okTierClassified: (tierLabel) => `价格档位已自动归类为 ${tierLabel}。`,
    errTierRun: 'AI 分类处理失败。',
    errSaveNeedName: '商品名称不能为空。',
    okProductUpdated: (name) => `商品“${name}”已更新并保存至本设备。`,
    okProductAdded: (name) => `新商品“${name}”已保存至本设备。`,
    errSaveProduct: '保存商品失败。',
    errProductNotFoundDevice: '在设备存储中未找到该商品。',
    okInventoryUpdated: (name, price, qty) => `“${name}”价格与库存已保存（${price} · 库存 ${qty}）。`,
    errInventoryFailed: '保存库存或价格更改失败。',
    errProductNotFound: '未找到该商品。',
    okProductDeleted: (name) => `商品“${name}”已从设备存储中永久删除。`,
    errDeleteProduct: '删除商品失败。',
    okBackupExported: (storeName) => `门店“${storeName}”的完整数据备份文件已成功下载。`,
    errBackupExport: '导出备份文件失败。',
    okBackupImported: (products, ads) =>
      `备份恢复成功（已在本设备保存 ${products} 件商品与 ${ads} 条广告媒体）。`,
    errBackupImport: '读取备份文件失败。',
    errStaffPassMin: '新员工密码至少需要 4 个字符。',
    errStaffPassMismatch: '两次输入的确认密码与新密码不一致。',
    errStaffPassTrial: '试用账号密码不可修改。',
    okStaffPassUpdated: '店员登录密码已更新！店员可立即使用新密码登录。',
    errStaffPassSave: '修改店员密码失败。',
    okBgSaved: '自定义背景已保存！所有门店页面现已展示您选择的背景。',
    errBgProcess: '处理背景图片失败。',
    okBgReset: '背景已恢复为默认柔和主题。',
    backToHome: '返回首页',
    loginTitle: '店员与店主管理面板',
    loginSubtitle: '使用店员账号 ID 或店主菜单账号 ID 登录',
    loginUidLabel: '账号 ID（店员 / 店主）',
    loginUidPlaceholder: '输入账号 ID',
    loginPassLabel: '密码',
    loginPassPlaceholder: '输入密码',
    togglePassAria: '显示或隐藏密码',
    verifying: '验证中...',
    signInBtn: '登录',
    featuresTitle: '门店管理功能：',
    feat1: 'AI 自动识图上传',
    feat2: '价格与折扣',
    feat3: '库存更新',
    feat4: '品牌与分类',
    feat5: '付费广告',
    feat6: '店主菜单',
    filterTitle: '结构化筛选：先选品牌，再选商品分类',
    resetAllFilters: '重置全部筛选',
    step1Brand: '1. 选择品牌名称',
    allBrands: (count) => `全部品牌 (${count})`,
    step2Category: '2. 选择商品分类',
    forBrand: (brand) => `属于品牌“${brand}”`,
    allBrandsParen: '（全部品牌）',
    allCategories: '全部分类',
    staffPrefix: '店员：',
    ownerPrefix: '店主：',
    planActiveUntil: (dateStr) => `套餐有效至 ${dateStr}`,
    storeAdActiveUntil: (dateStr) => `门店广告有效至 ${dateStr}`,
    tabProducts: (count) => `商品管理 (${count})`,
    tabInventory: '价格、折扣与库存',
    tabOrders: (count) => `新订单 (${count})`,
    tabPriority: (count) => `优先订单 (${count})`,
    tabHistory: (count) => `历史订单 (${count})`,
    tabOwner: '店主菜单',
    tabAds: '付费广告',
    tabBackground: '自定义背景',
    logoutToHome: '退出并返回首页',
    trialPriorityLocked: '试用账号模式下“优先订单”功能已锁定。',
    localStorageTitle: (storeName) => `设备本地存储 · ${storeName}`,
    localStorageDesc: (products, ads, banners, orders) =>
      `所有商品、图片、价格、折扣、库存、报表与门店广告均保存在本设备（${products} 件商品 · ${ads} 条视频 · ${banners} 条横幅 · ${orders} 条交易记录）。`,
    saveBackup: '保存备份',
    restoreBackup: '恢复备份',
    searchProductsPlaceholder: '搜索商品名称、品牌、分类或条码...',
    addProductBtn: '添加新商品（AI 自动识图）',
    loadingProducts: '正在加载商品数据...',
    emptyProductsTitle: '当前筛选下暂无商品',
    emptyProductsDesc: '点击“添加新商品”录入商品，或调整品牌与分类筛选条件。',
    stockLabel: (qty) => `· 库存 ${qty}`,
    processingPhotoAi: 'AI 处理图片中...',
    replacePhotoAi: '更换图片 (Auto AI)',
    editBtn: '编辑',
    deleteBtn: '删除',
    inventoryTitle: '管理门店价格、折扣与库存',
    inventorySubtitle: '在此直接设置原价、折扣（百分比或金额）以及当前库存数量。',
    searchInventoryPlaceholder: '搜索商品...',
    thBrandProduct: '品牌与商品',
    thNormalPrice: '原价 (Rp)',
    thDiscount: '折扣 (% / Rp)',
    thFinalPrice: '最终售价',
    thStock: '库存',
    thAction: '操作',
    discNone: '无',
    savingBtn: '保存中...',
    saveBtn: '保存',
    ownerActiveBanner: (storeName) =>
      `店主菜单已解锁 · 正在展示门店 ${storeName} 的品牌销售报表与经营表现。`,
    lockOwnerBtn: '锁定店主菜单',
    editStaffPassTitle: '修改店员登录密码',
    editStaffPassDesc:
      '店主专属：为店员账号（User ID: {uid}）更新登录密码，修改后立即生效。',
    trialFixedCredsNote: '试用账号使用固定凭证（店员与店主密码不可更改）。',
    newStaffPassLabel: '新店员密码',
    min4CharsPlaceholder: '至少 4 位字符',
    confirmStaffPassLabel: '重复新密码（可选）',
    repeatPassPlaceholder: '再次输入新密码',
    saveStaffPassBtn: '保存店员密码',
    ownerUnlockTitle: '验证店主菜单账号',
    ownerUnlockSubtitle:
      '请输入店主菜单账号 ID 与密码（非店员账号），以查看品牌销售报表及门店经营数据。',
    ownerUidLabel: '店主菜单账号 ID',
    ownerUidPlaceholder: '输入店主账号 ID',
    ownerPassLabel: '店主菜单密码',
    ownerPassPlaceholder: '输入店主密码',
    openOwnerBtn: '打开店主菜单',
    adsManagerTitle: '门店付费广告菜单（10 条最长 3 分钟视频与 10 张横幅图）',
    adsManagerSubtitle:
      '上传最多 10 条自动有声促销视频与 10 张横幅图片。横幅图片将在顾客浏览的所有页面自动轮播展示。',
    bgTitle: '自定义应用背景',
    bgSubtitle:
      '更换门店全部页面（首页、目录、店员与店主面板）的背景图片。图片保存在设备中并自动同步。',
    processingBtn: '处理中...',
    uploadBgBtn: '上传背景图片',
    resetDefaultBtn: '恢复默认',
    bgPreviewTitle: '当前背景预览',
    bgCustomAlt: '门店自定义背景',
    bgCustomActive: '已启用自定义背景',
    bgCustomDesc:
      '您选择的背景已在当前门店所有页面生效。随时点击“恢复默认”即可切回默认柔和主题。',
    bgHolidayActive: (name) => `自动节日主题：${name}`,
    bgDefaultActive: '默认背景已启用（天蓝与薄荷柔和主题）',
    bgHolidayDesc: '当前正根据日历自动启用节日主题。在上方上传图片即可更换为您门店专属的背景。',
    bgDefaultDesc: '尚未上传自定义背景图片。点击上方按钮上传您门店专属的背景照片或海报。',
    modalEditTitle: '编辑商品信息',
    modalAddTitle: '添加新商品',
    modalSubtitle:
      '上传商品图片 -> 填写品牌、名称、价格与促销 -> 点击 AI 助手自动生成说明、适用年龄与成分。',
    step1PhotoTitle: '1. 上传商品图片（选图即自动 AI 识别）',
    step1PhotoDesc:
      '选择商品包装图后 AI 将自动识别品牌与商品名称，随后您可检查并调整价格、促销与库存。',
    photoPrimaryLabel: '商品主图 *',
    photoFrontLabel: '正面包装（可选）',
    photoBackLabel: '背面包装（可选）',
    chooseUploadImg: '选择 / 上传图片',
    replaceImg: '更换图片',
    uploadImg: '上传图片',
    altPrimary: '主图',
    altFront: '正面',
    altBack: '背面',
    step2IdentityTitle: '2. 品牌、分类与商品信息',
    selectBrandLabel: '选择品牌 *',
    chooseBrandOpt: '选择品牌...',
    addNewBrandOpt: '+ 新增品牌',
    chooseFromListBtn: '从列表选择',
    newBrandPlaceholder: '输入新品牌名称...',
    categoryLabel: '商品分类 *',
    brandCatGroup: (brand) => `品牌 ${brand} 所属分类`,
    otherCatGroup: '其他商品分类',
    productNameLabel: '商品名称 *',
    productNamePlaceholder: '例如：Lactogen 1 Gold 750g',
    variantLabel: '规格 / 口味',
    variantPlaceholder: '例如：原味 / 香草 / S 码',
    sizeVolumeLabel: '容量 / 包装规格',
    sizeVolumePlaceholder: '例如：750g / 200ml / 44 片',
    barcodeLabel: '条形码（可选）',
    barcodePlaceholder: '扫描或输入条码',
    step3PriceTitle: '3. 门店售价、促销折扣与库存',
    normalPriceLabel: '门店原价 (Rp) *',
    promoTypeLabel: '促销折扣类型',
    promoNone: '无促销',
    promoPercent: '百分比 (%)',
    promoNominal: '直减金额 (Rp)',
    discPercentValueLabel: '折扣比例 (%)',
    discNominalValueLabel: '减免金额 (Rp)',
    discPercentPlaceholder: '例如：15',
    discNominalPlaceholder: '例如：15000',
    stockQtyLabel: '门店库存数量 *',
    finalConsumerPriceLabel: '顾客端展示最终价',
    discountCutLabel: (amount) => `优惠 ${amount}`,
    tierLabel: '竞品价格档位 (AI)',
    tierAuto: '自动',
    tierGold: 'Gold（超值 / 经济型）',
    tierPlatinum: 'Platinum（中端优选）',
    tierPremium: 'Premium（高端 / 旗舰）',
    checkTierBtn: '检测档位',
    step4AiTitle: '4. 商品说明、适用年龄建议与成分表',
    step4AiDescPre: '点击 ',
    step4AiDescStrong: 'AI 助手',
    step4AiDescPost:
      ' 按钮即可自动填充商品说明、适用年龄建议与成分信息（不会更改品牌、商品名称、价格与促销）。',
    aiFillingBtn: 'AI 生成中...',
    aiHelperBtn: 'AI 助手',
    compositionLabel: '商品成分 / 配方',
    compositionPlaceholder: '点击 AI 助手后自动填充...',
    ageLabel: '适用年龄建议',
    agePlaceholder: '例如：0-6 个月婴儿 / 1-3 岁幼儿',
    descriptionLabel: '商品简介 / 说明',
    descriptionPlaceholder: '简短商品说明...',
    specsLabel: '商品规格参数',
    benefitsLabel: '核心功效 / 卖点',
    usageLabel: '使用说明',
    sourceLabel: '信息来源',
    sourcePlaceholder: '官方包装 / AI',
    cancelBtn: '取消',
    saveProductBtn: '保存商品',
    deleteModalTitle: '确认删除该商品？',
    deleteModalDesc: (name, brand) =>
      `商品 ${name}（${brand}）将从商品目录、规格、照片及门店库存中永久删除。`,
    deletingBtn: '删除中...',
    confirmDeleteBtn: '确认删除',
  },
  en: {
    otherBrand: 'Other',
    standardVariant: 'Standard',
    errSessionExpired: 'Staff session expired. Please sign in again.',
    errLoadProducts: 'Failed to load products.',
    errUidPassRequired: 'User ID and password are required.',
    errStoreInactive: 'Store package is inactive or has been deactivated by the Developer.',
    errInvalidCreds: 'Incorrect User ID or password.',
    errOfflineLogin: 'Offline sign in failed. Please check your User ID & Password.',
    errLoginFailed: 'Sign in failed.',
    errOwnerUidPassRequired: 'Owner Menu User ID and Password are required.',
    errOwnerInvalid: 'Incorrect Owner User ID or Password.',
    errOwnerOfflineMismatch:
      'Owner Menu User ID or Password does not match the saved store credentials.',
    errOwnerVerifyFailed: 'Failed to verify Owner Menu access.',
    errAiOfflineMode: 'Offline mode is active. Connect to the internet to use Auto AI Helper.',
    errAiDeviceOffline: 'Device is offline. Connect to the internet to use AI Helper.',
    errAiNeedNameOrPhoto:
      'Please enter a Product Name or upload a Product Photo before clicking AI Helper.',
    errAiFailed: 'Failed to run AI Helper.',
    okAiDone: (sec) =>
      `AI Helper finished in ${sec}s! Description, Age Recommendation, Ingredients & Price Tier have been filled automatically.`,
    errAiTimeout: 'AI connection timed out. Please click AI Helper once more.',
    errAiRun: 'Failed to run AI Helper.',
    errUploadImg: 'Failed to upload image.',
    errQuickAiOffline: 'Auto AI Photo Replace requires an internet connection for AI analysis.',
    errQuickAiRead: 'AI failed to read the product photo.',
    okQuickAiUpdated: (name) =>
      `Photo for "${name}" was replaced and updated automatically by AI.`,
    errQuickAiTimeout: 'AI photo processing took too long. Please try again shortly.',
    errQuickAiFailed: 'Failed to replace product photo.',
    errTierNeedName: 'Please enter Product Name and Store Price first.',
    errTierFailed: 'Failed to classify price tier.',
    okTierClassified: (tierLabel) => `Price tier automatically classified as ${tierLabel}.`,
    errTierRun: 'Failed to run AI classification.',
    errSaveNeedName: 'Product name is required.',
    okProductUpdated: (name) => `Product "${name}" updated and saved on this device.`,
    okProductAdded: (name) => `New product "${name}" saved on this device.`,
    errSaveProduct: 'Failed to save product.',
    errProductNotFoundDevice: 'Product not found in device storage.',
    okInventoryUpdated: (name, price, qty) =>
      `Price & stock for "${name}" saved (${price} · Stock ${qty}).`,
    errInventoryFailed: 'Failed to save stock/price changes.',
    errProductNotFound: 'Product not found.',
    okProductDeleted: (name) => `Product "${name}" permanently deleted from device storage.`,
    errDeleteProduct: 'Failed to delete product.',
    okBackupExported: (storeName) => `Full backup file for "${storeName}" downloaded successfully.`,
    errBackupExport: 'Failed to export backup file.',
    okBackupImported: (products, ads) =>
      `Backup restored (${products} products & ${ads} ad media items saved on device).`,
    errBackupImport: 'Failed to read backup file.',
    errStaffPassMin: 'New staff password must be at least 4 characters.',
    errStaffPassMismatch: 'Password confirmation does not match the new password.',
    errStaffPassTrial: 'Trial Account password cannot be changed.',
    okStaffPassUpdated:
      'Store Staff login password updated! Staff can immediately sign in using the new password.',
    errStaffPassSave: 'Failed to update staff password.',
    okBgSaved:
      'Custom background saved! All pages of your store now display your selected background.',
    errBgProcess: 'Failed to process background image.',
    okBgReset: 'Background restored to the default pastel theme.',
    backToHome: 'Back to Main Page',
    loginTitle: 'Store Staff & Owner Portal',
    loginSubtitle: 'Sign in with your Store Staff User ID or Owner Menu User ID',
    loginUidLabel: 'User ID (Store Staff / Owner Menu)',
    loginUidPlaceholder: 'Enter User ID',
    loginPassLabel: 'Password',
    loginPassPlaceholder: 'Enter Password',
    togglePassAria: 'Show or hide password',
    verifying: 'Verifying...',
    signInBtn: 'Sign In',
    featuresTitle: 'Store Management Features:',
    feat1: 'Auto AI Photo Upload',
    feat2: 'Price & Discounts',
    feat3: 'Stock Updates',
    feat4: 'Brand & Category',
    feat5: 'Paid Ads',
    feat6: 'Owner Menu',
    filterTitle: 'Structured Filter: Choose Brand then Product Category',
    resetAllFilters: 'Reset All Filters',
    step1Brand: '1. Select Brand Name',
    allBrands: (count) => `All Brands (${count})`,
    step2Category: '2. Select Product Category',
    forBrand: (brand) => `for Brand "${brand}"`,
    allBrandsParen: '(All Brands)',
    allCategories: 'All Categories',
    staffPrefix: 'Staff:',
    ownerPrefix: 'Owner:',
    planActiveUntil: (dateStr) => `Plan active until ${dateStr}`,
    storeAdActiveUntil: (dateStr) => `Store Ads active until ${dateStr}`,
    tabProducts: (count) => `Manage Products (${count})`,
    tabInventory: 'Price, Discount & Stock',
    tabOrders: (count) => `Incoming Orders (${count})`,
    tabPriority: (count) => `Priority Orders (${count})`,
    tabHistory: (count) => `Order History (${count})`,
    tabOwner: 'Owner Menu',
    tabAds: 'Paid Ads',
    tabBackground: 'Customize Background',
    logoutToHome: 'Exit to Home',
    trialPriorityLocked: 'Priority Orders feature is locked in Trial Account mode.',
    localStorageTitle: (storeName) => `Local Device Storage · ${storeName}`,
    localStorageDesc: (products, ads, banners, orders) =>
      `All products, photos, prices, discounts, stock, reports & store ads are saved on this device (${products} products · ${ads} videos · ${banners} banners · ${orders} transactions).`,
    saveBackup: 'Save Backup',
    restoreBackup: 'Restore Backup',
    searchProductsPlaceholder: 'Search product name, brand, category, or barcode...',
    addProductBtn: 'Add New Product (Auto AI Photo Upload)',
    loadingProducts: 'Loading products...',
    emptyProductsTitle: 'No products match this filter',
    emptyProductsDesc:
      'Click "Add New Product" to add items or adjust your Brand & Category filter selection.',
    stockLabel: (qty) => `· Stock ${qty}`,
    processingPhotoAi: 'Processing AI Photo...',
    replacePhotoAi: 'Replace Photo (Auto AI)',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    inventoryTitle: 'Manage Store Price, Discount & Stock',
    inventorySubtitle:
      'Set regular price, discount (% or fixed Rp), and stock quantity directly here.',
    searchInventoryPlaceholder: 'Search products...',
    thBrandProduct: 'Brand & Product',
    thNormalPrice: 'Regular Price (Rp)',
    thDiscount: 'Discount (% / Rp)',
    thFinalPrice: 'Final Price',
    thStock: 'Stock',
    thAction: 'Action',
    discNone: 'None',
    savingBtn: 'Saving...',
    saveBtn: 'Save',
    ownerActiveBanner: (storeName) =>
      `Owner Menu Active · Showing brand sales reports & store performance for ${storeName}.`,
    lockOwnerBtn: 'Lock Owner Menu',
    editStaffPassTitle: 'Edit Store Staff Login Password',
    editStaffPassDesc:
      'Owner only: update the login password for the Store Staff account (User ID: {uid}). Takes effect immediately.',
    trialFixedCredsNote:
      'Trial Account uses fixed credentials (Staff & Owner passwords cannot be modified).',
    newStaffPassLabel: 'New Store Staff Password',
    min4CharsPlaceholder: 'Minimum 4 characters',
    confirmStaffPassLabel: 'Repeat New Password (Optional)',
    repeatPassPlaceholder: 'Retype new password',
    saveStaffPassBtn: 'Save Staff Password',
    ownerUnlockTitle: 'Verify Owner Menu Account',
    ownerUnlockSubtitle:
      'Enter Owner Menu User ID and Password (not Staff User ID) to view brand sales reports and store performance.',
    ownerUidLabel: 'Owner Menu User ID',
    ownerUidPlaceholder: 'Enter Owner User ID',
    ownerPassLabel: 'Owner Menu Password',
    ownerPassPlaceholder: 'Enter Owner Password',
    openOwnerBtn: 'Open Owner Menu',
    adsManagerTitle: 'Store Paid Ads Menu (10 Videos Max 3 Min & 10 Image Banners)',
    adsManagerSubtitle:
      'Upload up to 10 auto-sound promo videos and 10 banner images for your store. Banners appear automatically on all consumer pages.',
    bgTitle: 'Customize App Background',
    bgSubtitle:
      'Change the background image across all store pages (Home, Catalog, Staff, Owner). Saved on device and synced automatically.',
    processingBtn: 'Processing...',
    uploadBgBtn: 'Upload Background Image',
    resetDefaultBtn: 'Reset Default',
    bgPreviewTitle: 'Current Background Preview',
    bgCustomAlt: 'Custom store background',
    bgCustomActive: 'Custom Background Active',
    bgCustomDesc:
      'Your selected background is active across all pages of this store. Click "Reset Default" anytime to revert to the default pastel theme.',
    bgHolidayActive: (name) => `Auto Holiday Theme: ${name}`,
    bgDefaultActive: 'Default Background Active (Sky & Mint Pastel)',
    bgHolidayDesc:
      'Seasonal holiday theme is currently active based on the calendar. Upload an image above to use your own store background.',
    bgDefaultDesc:
      'No custom background uploaded yet. Upload your store photo or banner design using the button above.',
    modalEditTitle: 'Edit Product Data',
    modalAddTitle: 'Add New Product',
    modalSubtitle:
      'Upload Product Photo -> Fill Brand, Name, Price & Promo -> Click AI Helper for Description, Age Recommendation & Ingredients.',
    step1PhotoTitle: '1. Upload Product Photo (Auto AI on selection)',
    step1PhotoDesc:
      'Select a product package photo so AI automatically detects Brand & Product Name, then review or adjust price, promo, and stock.',
    photoPrimaryLabel: 'Main Product Photo *',
    photoFrontLabel: 'Front Packaging (Optional)',
    photoBackLabel: 'Back Packaging (Optional)',
    chooseUploadImg: 'Choose / Upload Image',
    replaceImg: 'Replace Image',
    uploadImg: 'Upload Image',
    altPrimary: 'Main',
    altFront: 'Front',
    altBack: 'Back',
    step2IdentityTitle: '2. Brand, Category & Product Identity',
    selectBrandLabel: 'Select Brand *',
    chooseBrandOpt: 'Select Brand...',
    addNewBrandOpt: '+ Add New Brand',
    chooseFromListBtn: 'Choose from List',
    newBrandPlaceholder: 'Type new brand name...',
    categoryLabel: 'Product Category *',
    brandCatGroup: (brand) => `Categories for Brand ${brand}`,
    otherCatGroup: 'Other Product Categories',
    productNameLabel: 'Product Name *',
    productNamePlaceholder: 'Example: Lactogen 1 Gold 750g',
    variantLabel: 'Variant / Flavor',
    variantPlaceholder: 'Example: Plain / Vanilla / S',
    sizeVolumeLabel: 'Size / Packaging / Content',
    sizeVolumePlaceholder: 'Example: 750g / 200ml / 44 pcs',
    barcodeLabel: 'Barcode (Optional)',
    barcodePlaceholder: 'Scan / type barcode',
    step3PriceTitle: '3. Store Price, Promo Discount & Stock',
    normalPriceLabel: 'Regular Store Price (Rp) *',
    promoTypeLabel: 'Promo Discount Type',
    promoNone: 'No Promo',
    promoPercent: 'Percent (%)',
    promoNominal: 'Fixed Amount (Rp)',
    discPercentValueLabel: 'Discount Value (%)',
    discNominalValueLabel: 'Discount Amount (Rp)',
    discPercentPlaceholder: 'Example: 15',
    discNominalPlaceholder: 'Example: 15000',
    stockQtyLabel: 'Store Stock Quantity *',
    finalConsumerPriceLabel: 'Final Price Shown to Consumers',
    discountCutLabel: (amount) => `Discount ${amount}`,
    tierLabel: 'Competitor Price Tier (AI)',
    tierAuto: 'Automatic',
    tierGold: 'Gold (Most Affordable / Economy)',
    tierPlatinum: 'Platinum (Mid-Range)',
    tierPremium: 'Premium (Top / Flagship)',
    checkTierBtn: 'Check Tier',
    step4AiTitle: '4. Product Description, Age Recommendation & Ingredients',
    step4AiDescPre: 'Click the ',
    step4AiDescStrong: 'AI Helper',
    step4AiDescPost:
      ' button so AI automatically fills description, age guidance, and ingredients (Brand, Name, Price & Promo remain unchanged).',
    aiFillingBtn: 'AI Filling...',
    aiHelperBtn: 'AI Helper',
    compositionLabel: 'Product Ingredients (Composition)',
    compositionPlaceholder: 'Auto-filled when clicking AI Helper...',
    ageLabel: 'Recommended Age Usage',
    agePlaceholder: 'Example: Infants 0-6 months / Kids 1-3 years',
    descriptionLabel: 'Product Description',
    descriptionPlaceholder: 'Short product description...',
    specsLabel: 'Product Specifications',
    benefitsLabel: 'Key Benefits',
    usageLabel: 'Usage Instructions',
    sourceLabel: 'Information Source',
    sourcePlaceholder: 'Official Packaging / AI',
    cancelBtn: 'Cancel',
    saveProductBtn: 'Save Product',
    deleteModalTitle: 'Delete This Product?',
    deleteModalDesc: (name, brand) =>
      `Product ${name} (${brand}) will be permanently removed from catalog, specs, photos, and store stock.`,
    deletingBtn: 'Deleting...',
    confirmDeleteBtn: 'Yes, Delete',
  },
  pt: {
    otherBrand: 'Outros',
    standardVariant: 'Padrão',
    errSessionExpired: 'Sessão de funcionário expirada. Inicie sessão novamente.',
    errLoadProducts: 'Falha ao carregar os produtos.',
    errUidPassRequired: 'O ID de Utilizador e a palavra-passe são obrigatórios.',
    errStoreInactive: 'O plano da loja está inativo ou foi desativado pelo Programador.',
    errInvalidCreds: 'ID de Utilizador ou palavra-passe inválidos.',
    errOfflineLogin: 'Falha ao entrar offline. Verifique o seu ID e palavra-passe.',
    errLoginFailed: 'Falha ao iniciar sessão.',
    errOwnerUidPassRequired: 'O ID e a palavra-passe do Menu Proprietário são obrigatórios.',
    errOwnerInvalid: 'ID de Proprietário ou palavra-passe incorretos.',
    errOwnerOfflineMismatch:
      'As credenciais do Menu Proprietário não coincidem com os dados guardados da loja.',
    errOwnerVerifyFailed: 'Falha ao verificar acesso ao Menu Proprietário.',
    errAiOfflineMode: 'Modo offline ativo. Ligue-se à internet para usar o Assistente IA.',
    errAiDeviceOffline: 'Dispositivo offline. Ligue-se à internet para usar o Assistente IA.',
    errAiNeedNameOrPhoto:
      'Preencha o Nome do Produto ou carregue uma Foto antes de clicar em Assistente IA.',
    errAiFailed: 'Falha ao executar o Assistente IA.',
    okAiDone: (sec) =>
      `Assistente IA concluído em ${sec}s! Descrição, Idade Recomendada, Ingredientes e Escalão preenchidos automaticamente.`,
    errAiTimeout: 'Tempo limite da IA excedido. Tente clicar novamente no botão Assistente IA.',
    errAiRun: 'Falha ao executar o Assistente IA.',
    errUploadImg: 'Falha ao carregar a imagem.',
    errQuickAiOffline: 'Substituir Foto Auto IA requer ligação à internet para análise.',
    errQuickAiRead: 'A IA não conseguiu ler a foto do produto.',
    okQuickAiUpdated: (name) => `Foto de "${name}" substituída e atualizada pela IA.`,
    errQuickAiTimeout: 'O processamento da foto IA demorou demasiado. Tente novamente.',
    errQuickAiFailed: 'Falha ao substituir a foto do produto.',
    errTierNeedName: 'Preencha primeiro o Nome do Produto e o Preço da Loja.',
    errTierFailed: 'Falha ao classificar o escalão de preço.',
    okTierClassified: (tierLabel) => `Escalão de preço classificado automaticamente como ${tierLabel}.`,
    errTierRun: 'Falha ao processar a classificação IA.',
    errSaveNeedName: 'O nome do produto é obrigatório.',
    okProductUpdated: (name) => `Produto "${name}" atualizado e guardado neste dispositivo.`,
    okProductAdded: (name) => `Novo produto "${name}" guardado neste dispositivo.`,
    errSaveProduct: 'Falha ao guardar o produto.',
    errProductNotFoundDevice: 'Produto não encontrado no armazenamento do dispositivo.',
    okInventoryUpdated: (name, price, qty) =>
      `Preço e stock de "${name}" guardados (${price} · Stock ${qty}).`,
    errInventoryFailed: 'Falha ao guardar alterações de stock/preço.',
    errProductNotFound: 'Produto não encontrado.',
    okProductDeleted: (name) => `Produto "${name}" eliminado permanentemente do dispositivo.`,
    errDeleteProduct: 'Falha ao eliminar o produto.',
    okBackupExported: (storeName) => `Backup completo de "${storeName}" transferido com sucesso.`,
    errBackupExport: 'Falha ao exportar o ficheiro de backup.',
    okBackupImported: (products, ads) =>
      `Backup restaurado (${products} produtos e ${ads} mídias guardados no dispositivo).`,
    errBackupImport: 'Falha ao ler o ficheiro de backup.',
    errStaffPassMin: 'A nova palavra-passe deve ter pelo menos 4 caracteres.',
    errStaffPassMismatch: 'A confirmação da palavra-passe não coincide.',
    errStaffPassTrial: 'A palavra-passe da conta Trial não pode ser alterada.',
    okStaffPassUpdated: 'Palavra-passe do funcionário atualizada com sucesso!',
    errStaffPassSave: 'Falha ao alterar a palavra-passe do funcionário.',
    okBgSaved: 'Fundo personalizado guardado! Todas as páginas da loja exibem agora o novo fundo.',
    errBgProcess: 'Falha ao processar a imagem de fundo.',
    okBgReset: 'Fundo restaurado para o tema pastel predefinido.',
    backToHome: 'Voltar à Página Inicial',
    loginTitle: 'Painel de Funcionário e Proprietário',
    loginSubtitle: 'Entre com o ID de Funcionário ou ID do Menu Proprietário',
    loginUidLabel: 'ID de Utilizador (Funcionário / Proprietário)',
    loginUidPlaceholder: 'Introduza o ID de Utilizador',
    loginPassLabel: 'Palavra-passe',
    loginPassPlaceholder: 'Introduza a palavra-passe',
    togglePassAria: 'Mostrar ou ocultar palavra-passe',
    verifying: 'A verificar...',
    signInBtn: 'Entrar',
    featuresTitle: 'Funcionalidades da Loja:',
    feat1: 'Upload Foto Auto IA',
    feat2: 'Preços e Descontos',
    feat3: 'Atualizar Stock',
    feat4: 'Marca e Categoria',
    feat5: 'Anúncios Pagos',
    feat6: 'Menu Proprietário',
    filterTitle: 'Filtro Estruturado: Escolha a Marca e depois a Categoria',
    resetAllFilters: 'Limpar Filtros',
    step1Brand: '1. Escolher Marca',
    allBrands: (count) => `Todas as Marcas (${count})`,
    step2Category: '2. Escolher Categoria',
    forBrand: (brand) => `para a Marca "${brand}"`,
    allBrandsParen: '(Todas as Marcas)',
    allCategories: 'Todas as Categorias',
    staffPrefix: 'Func.:',
    ownerPrefix: 'Prop.:',
    planActiveUntil: (dateStr) => `Plano ativo até ${dateStr}`,
    storeAdActiveUntil: (dateStr) => `Anúncios ativos até ${dateStr}`,
    tabProducts: (count) => `Gerir Produtos (${count})`,
    tabInventory: 'Preços, Descontos e Stock',
    tabOrders: (count) => `Pedidos (${count})`,
    tabPriority: (count) => `Prioritários (${count})`,
    tabHistory: (count) => `Histórico (${count})`,
    tabOwner: 'Menu Proprietário',
    tabAds: 'Anúncios Pagos',
    tabBackground: 'Personalizar Fundo',
    logoutToHome: 'Sair para o Início',
    trialPriorityLocked: 'Pedidos Prioritários bloqueado no modo Trial Account.',
    localStorageTitle: (storeName) => `Armazenamento Local · ${storeName}`,
    localStorageDesc: (products, ads, banners, orders) =>
      `Produtos, fotos, preços, descontos, stock, relatórios e anúncios guardados neste dispositivo (${products} produtos · ${ads} vídeos · ${banners} banners · ${orders} transações).`,
    saveBackup: 'Guardar Backup',
    restoreBackup: 'Restaurar Backup',
    searchProductsPlaceholder: 'Pesquisar nome, marca, categoria ou código de barras...',
    addProductBtn: 'Adicionar Produto (Upload Foto Auto IA)',
    loadingProducts: 'A carregar produtos...',
    emptyProductsTitle: 'Sem produtos neste filtro',
    emptyProductsDesc:
      'Clique em "Adicionar Produto" ou altere os filtros de Marca e Categoria.',
    stockLabel: (qty) => `· Stock ${qty}`,
    processingPhotoAi: 'A processar Foto IA...',
    replacePhotoAi: 'Trocar Foto (Auto IA)',
    editBtn: 'Editar',
    deleteBtn: 'Eliminar',
    inventoryTitle: 'Gerir Preços, Descontos e Stock',
    inventorySubtitle:
      'Defina o preço normal, desconto (% ou valor fixo) e quantidade em stock diretamente aqui.',
    searchInventoryPlaceholder: 'Pesquisar produto...',
    thBrandProduct: 'Marca e Produto',
    thNormalPrice: 'Preço Normal (Rp)',
    thDiscount: 'Desconto (% / Rp)',
    thFinalPrice: 'Preço Final',
    thStock: 'Stock',
    thAction: 'Ação',
    discNone: 'Sem',
    savingBtn: 'A guardar...',
    saveBtn: 'Guardar',
    ownerActiveBanner: (storeName) =>
      `Menu Proprietário Ativo · Relatórios de vendas por marca e desempenho de ${storeName}.`,
    lockOwnerBtn: 'Bloquear Menu Proprietário',
    editStaffPassTitle: 'Alterar Palavra-passe do Funcionário',
    editStaffPassDesc:
      'Exclusivo Proprietário: atualize a palavra-passe de acesso do funcionário (ID: {uid}).',
    trialFixedCredsNote: 'A conta Trial usa credenciais fixas que não podem ser alteradas.',
    newStaffPassLabel: 'Nova Palavra-passe do Funcionário',
    min4CharsPlaceholder: 'Mínimo 4 caracteres',
    confirmStaffPassLabel: 'Repetir Nova Palavra-passe (Opcional)',
    repeatPassPlaceholder: 'Digite novamente a palavra-passe',
    saveStaffPassBtn: 'Guardar Palavra-passe',
    ownerUnlockTitle: 'Verificar Conta do Proprietário',
    ownerUnlockSubtitle:
      'Introduza o ID e a palavra-passe do Menu Proprietário para aceder aos relatórios de vendas.',
    ownerUidLabel: 'ID do Menu Proprietário',
    ownerUidPlaceholder: 'Introduza o ID do Proprietário',
    ownerPassLabel: 'Palavra-passe do Proprietário',
    ownerPassPlaceholder: 'Introduza a palavra-passe',
    openOwnerBtn: 'Abrir Menu Proprietário',
    adsManagerTitle: 'Anúncios Pagos da Loja (10 Vídeos Máx 3 Min e 10 Banners)',
    adsManagerSubtitle:
      'Carregue até 10 vídeos com som automático e 10 imagens de banner. Os banners aparecem em todas as páginas do consumidor.',
    bgTitle: 'Personalizar Fundo da Aplicação',
    bgSubtitle:
      'Altere a imagem de fundo em todas as páginas da loja (Início, Catálogo, Funcionário, Proprietário).',
    processingBtn: 'A processar...',
    uploadBgBtn: 'Carregar Imagem de Fundo',
    resetDefaultBtn: 'Repor Predefinido',
    bgPreviewTitle: 'Pré-visualização do Fundo Atual',
    bgCustomAlt: 'Fundo personalizado da loja',
    bgCustomActive: 'Fundo Personalizado Ativo',
    bgCustomDesc:
      'O fundo escolhido está ativo em toda a loja. Clique em "Repor Predefinido" para voltar ao tema pastel.',
    bgHolidayActive: (name) => `Tema Sazonal Automático: ${name}`,
    bgDefaultActive: 'Fundo Predefinido Ativo (Pastel Céu e Menta)',
    bgHolidayDesc:
      'Um tema festivo está ativo automaticamente. Carregue uma imagem acima para usar o seu próprio fundo.',
    bgDefaultDesc: 'Nenhum fundo personalizado carregado. Use o botão acima para enviar uma imagem.',
    modalEditTitle: 'Editar Produto',
    modalAddTitle: 'Adicionar Novo Produto',
    modalSubtitle:
      'Carregar Foto -> Preencher Marca, Nome e Preço -> Clicar em Assistente IA para Descrição, Idade e Ingredientes.',
    step1PhotoTitle: '1. Carregar Foto do Produto (Auto IA ao escolher)',
    step1PhotoDesc:
      'Escolha uma foto da embalagem para a IA identificar Marca e Nome, depois ajuste preço, promoção e stock.',
    photoPrimaryLabel: 'Foto Principal *',
    photoFrontLabel: 'Embalagem Frente (Opcional)',
    photoBackLabel: 'Embalagem Verso (Opcional)',
    chooseUploadImg: 'Escolher / Carregar Imagem',
    replaceImg: 'Substituir Imagem',
    uploadImg: 'Carregar Imagem',
    altPrimary: 'Principal',
    altFront: 'Frente',
    altBack: 'Verso',
    step2IdentityTitle: '2. Identidade da Marca, Categoria e Produto',
    selectBrandLabel: 'Escolher Marca *',
    chooseBrandOpt: 'Escolher Marca...',
    addNewBrandOpt: '+ Nova Marca',
    chooseFromListBtn: 'Escolher da Lista',
    newBrandPlaceholder: 'Escreva o nome da nova marca...',
    categoryLabel: 'Categoria do Produto *',
    brandCatGroup: (brand) => `Categorias da Marca ${brand}`,
    otherCatGroup: 'Outras Categorias',
    productNameLabel: 'Nome do Produto *',
    productNamePlaceholder: 'Exemplo: Lactogen 1 Gold 750g',
    variantLabel: 'Variante / Sabor',
    variantPlaceholder: 'Exemplo: Natural / Baunilha / S',
    sizeVolumeLabel: 'Tamanho / Embalagem',
    sizeVolumePlaceholder: 'Exemplo: 750g / 200ml / 44 unid',
    barcodeLabel: 'Código de Barras (Opcional)',
    barcodePlaceholder: 'Ler ou escrever código',
    step3PriceTitle: '3. Preço, Desconto Promocional e Stock',
    normalPriceLabel: 'Preço Normal da Loja (Rp) *',
    promoTypeLabel: 'Tipo de Promoção',
    promoNone: 'Sem Promoção',
    promoPercent: 'Percentagem (%)',
    promoNominal: 'Valor Fixo (Rp)',
    discPercentValueLabel: 'Desconto (%)',
    discNominalValueLabel: 'Valor do Desconto (Rp)',
    discPercentPlaceholder: 'Exemplo: 15',
    discNominalPlaceholder: 'Exemplo: 15000',
    stockQtyLabel: 'Quantidade em Stock *',
    finalConsumerPriceLabel: 'Preço Final para o Consumidor',
    discountCutLabel: (amount) => `Desconto ${amount}`,
    tierLabel: 'Escalão de Preço (IA)',
    tierAuto: 'Automático',
    tierGold: 'Gold (Económico)',
    tierPlatinum: 'Platinum (Intermédio)',
    tierPremium: 'Premium (Topo de Gama)',
    checkTierBtn: 'Verificar',
    step4AiTitle: '4. Descrição, Idade Recomendada e Ingredientes',
    step4AiDescPre: 'Clique no botão ',
    step4AiDescStrong: 'Assistente IA',
    step4AiDescPost:
      ' para preencher automaticamente descrição, idade recomendada e ingredientes (Marca, Nome, Preço e Promoção não são alterados).',
    aiFillingBtn: 'IA a preencher...',
    aiHelperBtn: 'Assistente IA',
    compositionLabel: 'Ingredientes (Composição)',
    compositionPlaceholder: 'Preenchido ao clicar em Assistente IA...',
    ageLabel: 'Idade Recomendada',
    agePlaceholder: 'Exemplo: Bebés 0-6 meses / Crianças 1-3 anos',
    descriptionLabel: 'Descrição do Produto',
    descriptionPlaceholder: 'Breve descrição do produto...',
    specsLabel: 'Especificações',
    benefitsLabel: 'Benefícios Principais',
    usageLabel: 'Modo de Utilização',
    sourceLabel: 'Fonte de Informação',
    sourcePlaceholder: 'Embalagem Oficial / IA',
    cancelBtn: 'Cancelar',
    saveProductBtn: 'Guardar Produto',
    deleteModalTitle: 'Eliminar Este Produto?',
    deleteModalDesc: (name, brand) =>
      `O produto ${name} (${brand}) será eliminado permanentemente do catálogo, fotos e stock.`,
    deletingBtn: 'A eliminar...',
    confirmDeleteBtn: 'Sim, Eliminar',
  },
  ms: {
    otherBrand: 'Lain-lain',
    standardVariant: 'Standard',
    errSessionExpired: 'Sesi kakitangan tamat tempoh. Sila log masuk semula.',
    errLoadProducts: 'Gagal memuat data produk.',
    errUidPassRequired: 'ID Pengguna dan kata laluan wajib diisi.',
    errStoreInactive: 'Tempoh pakej kedai tidak aktif atau telah dinyahaktifkan oleh Pembangun.',
    errInvalidCreds: 'ID Pengguna atau kata laluan tidak sepadan.',
    errOfflineLogin: 'Gagal log masuk dalam mod luar talian. Semak ID Pengguna & Kata Laluan anda.',
    errLoginFailed: 'Gagal log masuk.',
    errOwnerUidPassRequired: 'ID Pengguna dan Kata Laluan Menu Pemilik wajib diisi.',
    errOwnerInvalid: 'ID Pengguna atau Kata Laluan Pemilik salah.',
    errOwnerOfflineMismatch:
      'ID Pengguna atau Kata Laluan Menu Pemilik tidak sepadan dengan data kedai yang disimpan.',
    errOwnerVerifyFailed: 'Gagal mengesahkan akses Menu Pemilik.',
    errAiOfflineMode:
      'Mod luar talian aktif. Sambungkan internet untuk menggunakan Bantuan AI automatik.',
    errAiDeviceOffline: 'Peranti luar talian. Sambungkan internet untuk memakai Bantuan AI.',
    errAiNeedNameOrPhoto:
      'Isi Nama Produk atau muat naik Foto Produk dahulu sebelum klik Bantuan AI.',
    errAiFailed: 'Gagal menjalankan Bantuan AI.',
    okAiDone: (sec) =>
      `Bantuan AI selesai dalam ${sec} saat! Keterangan, Cadangan Umur, Bahan Produk & Tahap Harga telah diisi secara automatik.`,
    errAiTimeout: 'Sambungan ke AI melebihi had masa. Cuba tekan butang Bantuan AI sekali lagi.',
    errAiRun: 'Gagal menjalankan Bantuan AI.',
    errUploadImg: 'Gagal memuat naik gambar.',
    errQuickAiOffline: 'Ganti Foto Auto AI memerlukan sambungan internet untuk analisis AI.',
    errQuickAiRead: 'Foto produk gagal dibaca AI.',
    okQuickAiUpdated: (name) =>
      `Foto produk "${name}" berjaya diganti dan dikemas kini AI secara automatik.`,
    errQuickAiTimeout: 'Proses Foto AI terlalu lama. Cuba ulang sebentar lagi.',
    errQuickAiFailed: 'Gagal mengganti foto produk.',
    errTierNeedName: 'Isi Nama Produk dan Harga Kedai terlebih dahulu.',
    errTierFailed: 'Gagal mengelaskan tahap harga.',
    okTierClassified: (tierLabel) => `Tahap harga dikelaskan secara automatik sebagai ${tierLabel}.`,
    errTierRun: 'Gagal memproses pengelasan AI.',
    errSaveNeedName: 'Nama produk wajib diisi.',
    okProductUpdated: (name) => `Produk "${name}" berjaya dikemas kini dan disimpan pada peranti ini.`,
    okProductAdded: (name) => `Produk baharu "${name}" berjaya disimpan pada peranti ini.`,
    errSaveProduct: 'Gagal menyimpan produk.',
    errProductNotFoundDevice: 'Produk tidak ditemui dalam storan peranti.',
    okInventoryUpdated: (name, price, qty) =>
      `Harga & stok "${name}" disimpan (${price} · Stok ${qty}).`,
    errInventoryFailed: 'Gagal menyimpan perubahan stok/harga.',
    errProductNotFound: 'Produk tidak ditemui.',
    okProductDeleted: (name) => `Produk "${name}" dipadam kekal daripada storan peranti.`,
    errDeleteProduct: 'Gagal memadam produk.',
    okBackupExported: (storeName) =>
      `Fail sandaran keseluruhan data kedai "${storeName}" berjaya dimuat turun.`,
    errBackupExport: 'Gagal mengeksport fail sandaran.',
    okBackupImported: (products, ads) =>
      `Sandaran berjaya dipulihkan (${products} produk & ${ads} media iklan disimpan pada peranti).`,
    errBackupImport: 'Gagal membaca fail sandaran.',
    errStaffPassMin: 'Kata laluan baharu kakitangan minimum 4 aksara.',
    errStaffPassMismatch: 'Pengesahan kata laluan tidak sepadan dengan kata laluan baharu.',
    errStaffPassTrial: 'Kata laluan akaun Percubaan tidak boleh diubah.',
    okStaffPassUpdated:
      'Kata laluan log masuk Kakitangan Kedai berjaya dikemas kini! Kakitangan boleh terus log masuk menggunakan kata laluan baharu.',
    errStaffPassSave: 'Gagal menukar kata laluan kakitangan.',
    okBgSaved:
      'Latar belakang tersuai berjaya disimpan! Semua halaman kedai kini memaparkan latar pilihan anda.',
    errBgProcess: 'Gagal memproses gambar latar belakang.',
    okBgReset: 'Latar belakang dikembalikan ke tema pastel lalai.',
    backToHome: 'Kembali ke Halaman Utama',
    loginTitle: 'Panel Kakitangan & Pemilik Kedai',
    loginSubtitle: 'Log masuk dengan ID Pengguna Kakitangan Kedai atau ID Pengguna Menu Pemilik',
    loginUidLabel: 'ID Pengguna (Kakitangan Kedai / Menu Pemilik)',
    loginUidPlaceholder: 'Masukkan ID Pengguna',
    loginPassLabel: 'Kata Laluan',
    loginPassPlaceholder: 'Masukkan Kata Laluan',
    togglePassAria: 'Papar atau sembunyikan kata laluan',
    verifying: 'Mengesahkan...',
    signInBtn: 'Log Masuk',
    featuresTitle: 'Ciri Pengurusan Kedai:',
    feat1: 'Muat Naik Foto Auto AI',
    feat2: 'Harga & Diskaun',
    feat3: 'Kemas Kini Stok',
    feat4: 'Jenama & Kategori',
    feat5: 'Iklan Berbayar',
    feat6: 'Menu Pemilik',
    filterTitle: 'Penapis Berstruktur: Pilih Jenama lalu Kategori Produk',
    resetAllFilters: 'Set Semula Semua Penapis',
    step1Brand: '1. Pilih Nama Jenama',
    allBrands: (count) => `Semua Jenama (${count})`,
    step2Category: '2. Pilih Kategori Produk',
    forBrand: (brand) => `untuk Jenama "${brand}"`,
    allBrandsParen: '(Semua Jenama)',
    allCategories: 'Semua Kategori',
    staffPrefix: 'Kakitangan:',
    ownerPrefix: 'Pemilik:',
    planActiveUntil: (dateStr) => `Pakej aktif sehingga ${dateStr}`,
    storeAdActiveUntil: (dateStr) => `Iklan Kedai Aktif sehingga ${dateStr}`,
    tabProducts: (count) => `Urus Produk (${count})`,
    tabInventory: 'Harga, Diskaun & Stok',
    tabOrders: (count) => `Pesanan Masuk (${count})`,
    tabPriority: (count) => `Pesanan Keutamaan (${count})`,
    tabHistory: (count) => `Sejarah Pesanan (${count})`,
    tabOwner: 'Menu Pemilik',
    tabAds: 'Iklan Berbayar',
    tabBackground: 'Sesuaikan Latar Belakang',
    logoutToHome: 'Keluar ke Utama',
    trialPriorityLocked: 'Ciri Pesanan Keutamaan dikunci dalam mod Trial Account.',
    localStorageTitle: (storeName) => `Storan Tempatan Peranti · ${storeName}`,
    localStorageDesc: (products, ads, banners, orders) =>
      `Semua produk, foto, harga, diskaun, stok, laporan & iklan kedai disimpan pada peranti ini (${products} produk · ${ads} video · ${banners} sepanduk · ${orders} transaksi).`,
    saveBackup: 'Simpan Sandaran',
    restoreBackup: 'Pulihkan Sandaran',
    searchProductsPlaceholder: 'Cari nama produk, jenama, kategori, atau kod bar...',
    addProductBtn: 'Tambah Produk Baharu (Muat Naik Foto Auto AI)',
    loadingProducts: 'Memuat data produk...',
    emptyProductsTitle: 'Tiada produk dalam penapis ini',
    emptyProductsDesc:
      'Klik "Tambah Produk Baharu" untuk menambah item atau tukar pilihan penapis Jenama & Kategori.',
    stockLabel: (qty) => `· Stok ${qty}`,
    processingPhotoAi: 'Memproses Foto AI...',
    replacePhotoAi: 'Ganti Foto (Auto AI)',
    editBtn: 'Sunting',
    deleteBtn: 'Padam',
    inventoryTitle: 'Urus Harga, Diskaun & Stok Kedai',
    inventorySubtitle:
      'Tetapkan harga biasa, potongan diskaun (% atau nominal Rp), dan jumlah stok terus di sini.',
    searchInventoryPlaceholder: 'Cari produk...',
    thBrandProduct: 'Jenama & Produk',
    thNormalPrice: 'Harga Biasa (Rp)',
    thDiscount: 'Diskaun (% / Rp)',
    thFinalPrice: 'Harga Akhir',
    thStock: 'Stok',
    thAction: 'Tindakan',
    discNone: 'Tiada',
    savingBtn: 'Menyimpan...',
    saveBtn: 'Simpan',
    ownerActiveBanner: (storeName) =>
      `Akses Menu Pemilik Aktif · Memaparkan laporan jualan jenama & prestasi kedai ${storeName}.`,
    lockOwnerBtn: 'Kunci Menu Pemilik',
    editStaffPassTitle: 'Sunting Kata Laluan Log Masuk Kakitangan Kedai',
    editStaffPassDesc:
      'Khas Pemilik: kemas kini kata laluan log masuk akaun Kakitangan Kedai (ID Pengguna: {uid}). Berkuat kuasa serta-merta.',
    trialFixedCredsNote:
      'Akaun Trial menggunakan kelayakan tetap (kata laluan Kakitangan & Pemilik tidak boleh diubah).',
    newStaffPassLabel: 'Kata Laluan Baharu Kakitangan Kedai',
    min4CharsPlaceholder: 'Minimum 4 aksara',
    confirmStaffPassLabel: 'Ulang Kata Laluan Baharu (Pilihan)',
    repeatPassPlaceholder: 'Taip semula kata laluan baharu',
    saveStaffPassBtn: 'Simpan Kata Laluan Kakitangan',
    ownerUnlockTitle: 'Sahkan Akaun Menu Pemilik',
    ownerUnlockSubtitle:
      'Masukkan ID Pengguna dan Kata Laluan Menu Pemilik (bukan ID Kakitangan) untuk melihat laporan jualan jenama dan prestasi kedai.',
    ownerUidLabel: 'ID Pengguna Menu Pemilik',
    ownerUidPlaceholder: 'Masukkan ID Pengguna Pemilik',
    ownerPassLabel: 'Kata Laluan Menu Pemilik',
    ownerPassPlaceholder: 'Masukkan Kata Laluan Pemilik',
    openOwnerBtn: 'Buka Menu Pemilik',
    adsManagerTitle: 'Menu Iklan Berbayar Kedai (10 Video Maks 3 Minit & 10 Sepanduk Gambar)',
    adsManagerSubtitle:
      'Muat naik sehingga 10 video promosi bersuara automatik dan 10 gambar sepanduk untuk kedai anda. Sepanduk dipaparkan di semua halaman pengguna.',
    bgTitle: 'Sesuaikan Latar Belakang Aplikasi',
    bgSubtitle:
      'Tukar gambar latar belakang semua halaman kedai anda (Utama, Katalog, Menu Kakitangan, Pemilik). Disimpan pada peranti & disegerakkan automatik.',
    processingBtn: 'Memproses...',
    uploadBgBtn: 'Muat Naik Gambar Latar',
    resetDefaultBtn: 'Set Semula Lalai',
    bgPreviewTitle: 'Pratonton Latar Belakang Semasa',
    bgCustomAlt: 'Latar belakang tersuai kedai',
    bgCustomActive: 'Latar Belakang Tersuai Aktif',
    bgCustomDesc:
      'Latar belakang pilihan anda aktif di semua halaman kedai ini. Klik "Set Semula Lalai" bila-bila masa untuk kembali ke tema pastel lalai.',
    bgHolidayActive: (name) => `Tema Perayaan Automatik: ${name}`,
    bgDefaultActive: 'Latar Belakang Lalai Aktif (Pastel Langit & Pudina)',
    bgHolidayDesc:
      'Tema perayaan automatik sedang aktif mengikut kalendar. Muat naik gambar di atas untuk menggantikannya dengan latar kedai anda sendiri.',
    bgDefaultDesc:
      'Belum ada gambar latar belakang tersuai. Muat naik foto atau rekaan latar kedai anda melalui butang di atas.',
    modalEditTitle: 'Sunting Data Produk',
    modalAddTitle: 'Tambah Produk Baharu',
    modalSubtitle:
      'Muat Naik Foto -> Isi Jenama, Nama, Harga & Promo -> Klik Bantuan AI untuk Keterangan, Cadangan Umur & Bahan Produk.',
    step1PhotoTitle: '1. Muat Naik Foto Produk (Auto AI semasa pilih foto)',
    step1PhotoDesc:
      'Pilih foto pembungkusan produk supaya AI mengenal pasti Jenama & Nama Produk secara automatik, kemudian semak atau laraskan harga, promo dan stok.',
    photoPrimaryLabel: 'Foto Utama Produk *',
    photoFrontLabel: 'Pembungkusan Hadapan (Pilihan)',
    photoBackLabel: 'Pembungkusan Belakang (Pilihan)',
    chooseUploadImg: 'Pilih / Muat Naik Gambar',
    replaceImg: 'Ganti Gambar',
    uploadImg: 'Muat Naik Gambar',
    altPrimary: 'Utama',
    altFront: 'Hadapan',
    altBack: 'Belakang',
    step2IdentityTitle: '2. Identiti Jenama, Kategori & Produk',
    selectBrandLabel: 'Pilih Jenama *',
    chooseBrandOpt: 'Pilih Jenama...',
    addNewBrandOpt: '+ Tambah Jenama Baharu',
    chooseFromListBtn: 'Pilih daripada Senarai',
    newBrandPlaceholder: 'Taip nama jenama baharu...',
    categoryLabel: 'Kategori Produk *',
    brandCatGroup: (brand) => `Kategori Produk Jenama ${brand}`,
    otherCatGroup: 'Kategori Produk Lain',
    productNameLabel: 'Nama Produk *',
    productNamePlaceholder: 'Contoh: Lactogen 1 Gold 750g',
    variantLabel: 'Varian / Perisa',
    variantPlaceholder: 'Contoh: Asli / Vanila / S',
    sizeVolumeLabel: 'Saiz / Pembungkusan / Isi',
    sizeVolumePlaceholder: 'Contoh: 750g / 200ml / 44 keping',
    barcodeLabel: 'Kod Bar (Pilihan)',
    barcodePlaceholder: 'Imbas / taip kod bar',
    step3PriceTitle: '3. Harga Kedai, Promo Diskaun & Stok',
    normalPriceLabel: 'Harga Biasa Kedai (Rp) *',
    promoTypeLabel: 'Jenis Promo Diskaun',
    promoNone: 'Tiada Promo',
    promoPercent: 'Peratus (%)',
    promoNominal: 'Nominal (Rp)',
    discPercentValueLabel: 'Nilai Diskaun (%)',
    discNominalValueLabel: 'Potongan Nominal (Rp)',
    discPercentPlaceholder: 'Contoh: 15',
    discNominalPlaceholder: 'Contoh: 15000',
    stockQtyLabel: 'Kuantiti Stok Kedai *',
    finalConsumerPriceLabel: 'Harga Akhir Dipaparkan kepada Pengguna',
    discountCutLabel: (amount) => `Potongan ${amount}`,
    tierLabel: 'Tahap Harga Pesaing (AI)',
    tierAuto: 'Automatik',
    tierGold: 'Gold (Paling Murah / Ekonomi)',
    tierPlatinum: 'Platinum (Pertengahan)',
    tierPremium: 'Premium (Tertinggi / Utama)',
    checkTierBtn: 'Semak Tahap',
    step4AiTitle: '4. Keterangan Produk, Cadangan Penggunaan Umur & Bahan Produk',
    step4AiDescPre: 'Klik butang ',
    step4AiDescStrong: 'Bantuan AI',
    step4AiDescPost:
      ' supaya AI mengisi keterangan produk, cadangan umur, dan bahan produk secara automatik (Jenama, Nama Produk, Harga & Promo tidak diubah).',
    aiFillingBtn: 'AI Mengisi...',
    aiHelperBtn: 'Bantuan AI',
    compositionLabel: 'Bahan-Bahan Produk (Komposisi)',
    compositionPlaceholder: 'Diisi automatik apabila klik Bantuan AI...',
    ageLabel: 'Cadangan Penggunaan Umur',
    agePlaceholder: 'Contoh: Bayi 0-6 bulan / Kanak-kanak 1-3 tahun',
    descriptionLabel: 'Keterangan / Deskripsi Produk',
    descriptionPlaceholder: 'Keterangan ringkas produk...',
    specsLabel: 'Spesifikasi Produk',
    benefitsLabel: 'Manfaat Utama',
    usageLabel: 'Arahan Penggunaan',
    sourceLabel: 'Sumber Maklumat',
    sourcePlaceholder: 'Pembungkusan Rasmi / AI',
    cancelBtn: 'Batal',
    saveProductBtn: 'Simpan Produk',
    deleteModalTitle: 'Padam Produk Ini?',
    deleteModalDesc: (name, brand) =>
      `Produk ${name} (${brand}) akan dipadam kekal daripada katalog, spesifikasi, foto, dan stok kedai.`,
    deletingBtn: 'Memadam...',
    confirmDeleteBtn: 'Ya, Padam',
  },
};
