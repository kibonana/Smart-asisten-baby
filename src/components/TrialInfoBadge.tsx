import React, { useState } from 'react';
import { HelpCircle, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export const TRIAL_SESSION_DURATION_MS = 30 * 60 * 1000;

export function formatTrialCountdown(remainingSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type TrialFeatureKey =
  | 'compare'
  | 'recommend'
  | 'info'
  | 'consumer_shop'
  | 'staff_portal'
  | 'priority_order'
  | 'catalog_search'
  | 'catalog_categories'
  | 'catalog_detail'
  | 'catalog_compare_bar'
  | 'compare_priority'
  | 'compare_result'
  | 'checkout_summary'
  | 'rating_card'
  | 'staff_products'
  | 'staff_inventory'
  | 'staff_incoming_orders'
  | 'staff_priority_orders'
  | 'staff_order_history'
  | 'staff_printer'
  | 'staff_owner'
  | 'owner_staff_password'
  | 'owner_payment_settings'
  | 'staff_ads'
  | 'staff_background'
  | 'staff_backup'
  | 'staff_ai_helper';

interface TrialGuideContent {
  title: string;
  fungsi: string;
  caraPakai: string;
}

export const TRIAL_FEATURE_GUIDES: Record<TrialFeatureKey, TrialGuideContent> = {
  compare: {
    title: 'Bandingkan Produk',
    fungsi:
      'Membantu orang tua membandingkan 2 sampai 3 produk bayi secara objektif (harga, komposisi, ukuran, dan manfaat) menggunakan AI.',
    caraPakai:
      'Klik tombol ini, buka kategori produk, centang "Pilih untuk Dibandingkan" pada 2–3 barang, lalu tekan tombol Bandingkan AI.',
  },
  recommend: {
    title: 'Dapatkan Rekomendasi AI',
    fungsi:
      'Mengelompokkan produk berdasarkan kelas harga Gold (Ekonomis), Platinum (Menengah), dan Premium agar sesuai anggaran dan kebutuhan bayi.',
    caraPakai:
      'Klik tombol ini untuk membuka katalog, pilih kategori, filter kelas harga atau bandingkan produk lalu masukkan kebutuhan khusus bayi Anda.',
  },
  info: {
    title: 'Lihat Informasi Lengkap',
    fungsi:
      'Menampilkan detail lengkap setiap barang seperti komposisi bahan, anjuran usia pakai, petunjuk penggunaan, dan ulasan pembeli.',
    caraPakai:
      'Buka katalog atau cari nama produk, lalu tekan "Lihat Informasi & Komposisi" pada kartu produk yang ingin diperiksa.',
  },
  consumer_shop: {
    title: 'Mulai Belanja · Konsumen',
    fungsi:
      'Tampilan utama yang digunakan pembeli di toko untuk menelusuri kategori barang, melihat harga promo, dan mengirim pesanan ke kasir.',
    caraPakai:
      'Klik kartu ini untuk mencoba pengalaman belanja sebagai konsumen toko, memilih produk ke keranjang, lalu klik Submit Order.',
  },
  staff_portal: {
    title: 'Portal Pegawai Toko',
    fungsi:
      'Pusat pengelolaan internal toko untuk mengelola orderan masuk, printer kasir, arsip transaksi, katalog produk, harga, dan iklan berbayar.',
    caraPakai:
      'Klik kartu ini atau tab Pegawai di navigasi atas untuk mengelola orderan, printer Bluetooth, produk, harga, iklan toko, dan background aplikasi.',
  },
  priority_order: {
    title: 'Orderan Prioritas',
    fungsi:
      'Menyediakan barcode permanen toko bagi pelanggan jarak jauh agar pesanan disiapkan lebih cepat dengan biaya prioritas.',
    caraPakai:
      'Fitur ini terkunci pada mode Trial Account dan otomatis aktif setelah toko didaftarkan secara resmi.',
  },
  catalog_search: {
    title: 'Pencarian Katalog Produk',
    fungsi:
      'Mempercepat konsumen menemukan merek, varian, atau kategori produk bayi yang tersedia di toko.',
    caraPakai:
      'Ketik nama produk, merek (contoh: Lactogen, Mamypoko), atau kata kunci di kolom cari lalu tekan tombol Cari.',
  },
  catalog_categories: {
    title: 'Kategori Produk Otomatis',
    fungsi:
      'Menampilkan hanya kategori produk yang memiliki stok aktif tersedia di toko agar konsumen tidak melihat etalase kosong.',
    caraPakai:
      'Klik "Buka Kategori →" pada salah satu kartu untuk melihat daftar merek (brand) serta produk yang tersedia di kategori tersebut.',
  },
  catalog_detail: {
    title: 'Kartu Produk & Detail Lengkap',
    fungsi:
      'Menampilkan harga normal/promo, sisa stok, kelas harga AI, tombol perbandingan, dan tombol beli langsung.',
    caraPakai:
      'Gunakan tombol "Lihat Informasi & Komposisi" untuk membaca bahan & usia pakai, atau tekan "Beli" untuk masuk ke Rincian Belanja.',
  },
  catalog_compare_bar: {
    title: 'Bilah Bandingkan Produk AI',
    fungsi:
      'Menampung hingga 3 produk pilihan yang ingin dibandingkan secara berdampingan dengan AI.',
    caraPakai:
      'Setelah memilih minimal 2 produk, tekan tombol "Bandingkan AI Sekarang" di bilah bawah layar.',
  },
  compare_priority: {
    title: 'Prioritas Kebutuhan Keluarga',
    fungsi:
      'Memberi arahan kepada AI mengenai hal terpenting bagi orang tua (harga hemat, anti-kolik, kualitas bahan, atau kondisi khusus bayi).',
    caraPakai:
      'Pilih satu atau beberapa chip prioritas, tulis catatan usia/kondisi bayi bila perlu, lalu klik "Rekomendasikan untuk Saya".',
  },
  compare_result: {
    title: 'Hasil Rekomendasi Utama AI',
    fungsi:
      'Merangkum pemenang perbandingan beserta alasan objektif, tabel kelebihan-kekurangan, dan peringatan konsultasi tenaga kesehatan bila diperlukan.',
    caraPakai:
      'Baca rekomendasi utama dan perbandingan tiap produk, lalu tekan "Beli Produk Rekomendasi" bila ingin langsung memesan.',
  },
  checkout_summary: {
    title: 'Rincian Belanja & Submit Order',
    fungsi:
      'Mencatat pesanan konsumen lengkap dengan nama pemesan, WhatsApp, catatan, serta rincian harga sebelum dikirim ke daftar Orderan Masuk pegawai toko.',
    caraPakai:
      'Isi nama & WhatsApp pemesan, atur jumlah beli dengan tombol + / -, lalu klik "Submit Order" untuk mengirim pesanan ke pegawai toko.',
  },
  rating_card: {
    title: 'Penilaian Layanan Konsumen',
    fungsi:
      'Mengumpulkan tingkat kepuasan pembeli terhadap kemudahan aplikasi toko sebagai bahan evaluasi pemilik toko.',
    caraPakai:
      'Sentuh salah satu tingkat kepuasan (Kurang Puas, Cukup Puas, atau Sangat Puas). Satu sesi hanya dapat mengirim satu penilaian.',
  },
  staff_products: {
    title: 'Kelola Produk (Menu Pegawai)',
    fungsi:
      'Menambah, mengedit, mengganti foto produk, dan menghapus item di etalase toko termasuk seluruh kategori kosong.',
    caraPakai:
      'Klik "Tambah Produk Baru" untuk input produk, atau gunakan tombol Edit / Ganti Foto / Hapus langsung pada setiap kartu produk.',
  },
  staff_inventory: {
    title: 'Harga, Diskon & Stok',
    fungsi:
      'Mengatur harga jual normal, potongan diskon (% atau Rp), dan update jumlah stok toko secara massal dalam satu tabel cepat.',
    caraPakai:
      'Ubah angka Harga Normal, pilih jenis Diskon (% / Rp), perbarui jumlah Stok pada baris produk, lalu klik tombol "Simpan".',
  },
  staff_incoming_orders: {
    title: 'Orderan Masuk Konsumen',
    fungsi:
      'Menampung seluruh pesanan baru reguler yang dikirim konsumen toko secara real-time lengkap dengan jam masuk 24 jam, tombol review, dan cetak struk kasir.',
    caraPakai:
      'Tekan "Review Orderan" untuk memeriksa rincian barang, atau tekan "Cetak Struk" untuk mencetak ke printer Bluetooth/browser lalu memindahkannya ke History Orderan.',
  },
  staff_priority_orders: {
    title: 'Orderan Prioritas (Pegawai)',
    fungsi:
      'Menampilkan antrean khusus pesanan yang dikirim konsumen melalui jalur Orderan Prioritas (+Rp 10.000) untuk toko ini.',
    caraPakai:
      'Fitur Orderan Prioritas terkunci pada mode Trial Account dan otomatis terbuka untuk akun toko resmi.',
  },
  staff_order_history: {
    title: 'History Orderan Toko',
    fungsi:
      'Arsip internal seluruh pesanan yang sudah selesai dicetak struknya, dilengkapi filter Harian, Mingguan, Bulanan dan ringkasan omzet transaksi.',
    caraPakai:
      'Pilih filter Harian/Mingguan/Bulanan untuk merekap total order & nilai transaksi, lalu klik salah satu baris untuk melihat jam masuk & jam cetak (format 24 jam).',
  },
  staff_printer: {
    title: 'Connect Printer Kasir',
    fungsi:
      'Menyambungkan perangkat pegawai ke printer thermal Bluetooth via Web Bluetooth API, atau menyediakan fallback cetak browser & preview struk.',
    caraPakai:
      'Klik "Connect Printer" untuk memilih perangkat Bluetooth yang menyala. Status koneksi Terhubung/Belum Terhubung tampil otomatis di panel atas.',
  },
  staff_owner: {
    title: 'Menu Owner (Laporan Toko)',
    fungsi:
      'Menampilkan analitik penjualan, total transaksi, merek terlaris, pencarian terbanyak, pengaturan password pegawai toko, dan ringkasan performa toko.',
    caraPakai:
      'Pada mode Trial Account fitur analitik terbuka agar Anda dapat meninjau filter periode laporan harian hingga bulanan.',
  },
  owner_staff_password: {
    title: 'Edit Password Login Pegawai Toko',
    fungsi:
      'Memungkinkan pemilik toko (Owner) memperbarui password login akun Pegawai Toko untuk store_id miliknya sehingga langsung berlaku di semua perangkat.',
    caraPakai:
      'Masukkan password baru pegawai minimal 4 karakter lalu klik Simpan Password Baru. Pada akun Trial, password tetap 1111 dan tidak dapat diubah.',
  },
  owner_payment_settings: {
    title: 'Pengaturan Metode Pembayaran Toko',
    fungsi:
      'Mengatur metode pembayaran yang tampil saat konsumen checkout (Cash, Transfer Bank, dan E-Wallet / QRIS) beserta rekening dan QRIS tujuan toko.',
    caraPakai:
      'Pada akun resmi, pemilik toko dapat mengaktifkan metode pembayaran dan mengisi nomor rekening / QRIS tujuan secara real-time. Di akun Trial, hanya Cash yang aktif.',
  },
  staff_ads: {
    title: 'Iklan Berbayar Toko',
    fungsi:
      'Mengelola 10 slot video iklan full-screen bersuara (utama 1080×1920 px / 9:16, mendukung 16:9 & 1:1) saat konsumen membuka Katalog & Submit Order, serta 10 slot banner promosi.',
    caraPakai:
      'Unggah file video pendek atau gambar banner ke slot yang tersedia, isi nama brand dan durasi tayang, lalu cek penayangannya di alur belanja konsumen.',
  },
  staff_background: {
    title: 'Customize Background',
    fungsi:
      'Mengganti gambar latar belakang seluruh halaman aplikasi sesuai identitas visual atau promo musiman toko.',
    caraPakai:
      'Klik "Upload Gambar Background" untuk memilih foto dari perangkat, atau tekan "Reset Default" untuk kembali ke tema bayi pastel.',
  },
  staff_backup: {
    title: 'Penyimpanan Lokal & Backup',
    fungsi:
      'Menyimpan cadangan seluruh data produk, foto, dan pengaturan toko ke file JSON agar aman jika berganti perangkat.',
    caraPakai:
      'Tekan "Simpan Backup" untuk mengunduh file cadangan, atau "Pulihkan Backup" untuk mengimpor ulang file cadangan toko.',
  },
  staff_ai_helper: {
    title: 'Bantuan AI Pengisi Data Produk',
    fungsi:
      'Mengisi otomatis deskripsi, bahan/komposisi, anjuran usia pakai, manfaat, dan spesifikasi dari nama produk atau foto kemasan.',
    caraPakai:
      'Isi Brand & Nama Produk atau unggah foto kemasan terlebih dahulu, lalu tekan tombol "Bantuan AI" (Brand, Nama, & Harga tidak akan berubah).',
  },
};

interface TrialInfoBadgeProps {
  enabled?: boolean;
  featureKey: TrialFeatureKey;
  positionClass?: string;
}

const GUIDE_TO_I18N_KEY: Partial<Record<TrialFeatureKey, string>> = {
  consumer_shop: 'landing_consumer',
  priority_order: 'landing_priority_order',
  staff_portal: 'landing_staff',
  catalog_search: 'catalog_search',
  catalog_categories: 'catalog_categories',
  catalog_compare_bar: 'catalog_compare_bar',
  compare_priority: 'compare_tiers',
  compare_result: 'compare_buy_now',
  rating_card: 'rating_smileys',
  staff_printer: 'staff_printer_bar',
  staff_products: 'staff_tab_products',
  staff_inventory: 'staff_tab_inventory',
  staff_incoming_orders: 'staff_tab_orders',
  staff_order_history: 'staff_tab_history',
  staff_owner: 'staff_tab_owner_dash',
  staff_ads: 'staff_tab_ads',
  staff_background: 'staff_tab_customize',
  staff_ai_helper: 'staff_ai_helper',
  staff_backup: 'staff_backup',
};

const TRIAL_UI_LABELS = {
  id: {
    guidePrefix: 'Panduan:',
    guideAria: 'Panduan fitur',
    headerBadge: 'Panduan Fitur · Mode Trial',
    closeAria: 'Tutup panduan fitur',
    funcTitle: 'Fungsi Fitur',
    howTitle: 'Cara Memakai',
    okBtn: 'Mengerti',
  },
  zh: {
    guidePrefix: '功能说明：',
    guideAria: '功能指南',
    headerBadge: '功能指南 · 试用模式',
    closeAria: '关闭功能指南',
    funcTitle: '功能说明',
    howTitle: '使用方式',
    okBtn: '我知道了',
  },
  en: {
    guidePrefix: 'Guide:',
    guideAria: 'Feature guide',
    headerBadge: 'Feature Guide · Trial Mode',
    closeAria: 'Close feature guide',
    funcTitle: 'How It Helps',
    howTitle: 'How to Use',
    okBtn: 'Got It',
  },
  pt: {
    guidePrefix: 'Guia:',
    guideAria: 'Guia da funcionalidade',
    headerBadge: 'Guia · Modo Trial',
    closeAria: 'Fechar guia',
    funcTitle: 'Para Que Serve',
    howTitle: 'Como Utilizar',
    okBtn: 'Entendi',
  },
  ms: {
    guidePrefix: 'Panduan:',
    guideAria: 'Panduan ciri',
    headerBadge: 'Panduan Ciri · Mod Percubaan',
    closeAria: 'Tutup panduan ciri',
    funcTitle: 'Fungsi Ciri',
    howTitle: 'Cara Guna',
    okBtn: 'Faham',
  },
} as const;

export const TrialInfoBadge: React.FC<TrialInfoBadgeProps> = ({
  enabled = false,
  featureKey,
  positionClass = 'top-2 right-2',
}) => {
  const { language, getTrialGuide } = useI18n();
  const [open, setOpen] = useState(false);

  if (!enabled) return null;

  const baseGuide = TRIAL_FEATURE_GUIDES[featureKey];
  const mappedKey = GUIDE_TO_I18N_KEY[featureKey] || featureKey;
  const localizedGuide = language !== 'id' ? getTrialGuide(mappedKey) : null;
  const ui = TRIAL_UI_LABELS[language] || TRIAL_UI_LABELS.id;
  const displayTitle = localizedGuide?.title || baseGuide.title;
  const displayFungsi = localizedGuide?.description || baseGuide.fungsi;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        title={`${ui.guidePrefix} ${displayTitle}`}
        aria-label={`${ui.guideAria} ${displayTitle}`}
        className={`absolute ${positionClass} z-30 w-6 h-6 rounded-full bg-white hover:bg-[#E0F2FE] border-2 border-[#7DD3FC] text-[#0369A1] shadow-[0_3px_10px_rgba(125,211,252,0.4)] flex items-center justify-center text-[11px] font-display font-black leading-none cursor-pointer transition-transform hover:scale-110 active:scale-95`}
      >
        i
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`trial-guide-title-${featureKey}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.target === e.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full border border-sky-200 shadow-[0_24px_54px_rgba(148,163,184,0.3)] overflow-hidden text-left animate-pastel-enter"
          >
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] px-5 py-4 border-b border-sky-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-white border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0 shadow-xs">
                  <HelpCircle className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#0369A1]">
                    {ui.headerBadge}
                  </p>
                  <h3
                    id={`trial-guide-title-${featureKey}`}
                    className="font-display text-base font-extrabold text-[#1E293B] leading-snug break-words"
                  >
                    {displayTitle}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(false);
                }}
                aria-label={ui.closeAria}
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-sm">
              <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3.5 space-y-1">
                <p className="text-xs font-extrabold text-[#0369A1] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {ui.funcTitle}
                </p>
                <p className="text-[#475569] leading-relaxed text-[13px]">{displayFungsi}</p>
              </div>

              {language === 'id' && (
                <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-1">
                  <p className="text-xs font-extrabold text-[#92400E]">{ui.howTitle}</p>
                  <p className="text-[#475569] leading-relaxed text-[13px]">{baseGuide.caraPakai}</p>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(false);
                }}
                className="w-full min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-bold text-sm cursor-pointer shadow-[0_8px_20px_rgba(125,211,252,0.3)] btn-pastel-spring"
              >
                {ui.okBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
