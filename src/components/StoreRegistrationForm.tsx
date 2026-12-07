import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Film,
  ImagePlus,
  Percent,
  Receipt,
  Sparkles,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  applyDiscountToAmount,
  buildAdPlanOptions,
  buildSubscriptionPlanOptions,
  DEFAULT_PRICING_CONFIG,
  formatRupiah,
} from '../constants/categories';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import type {
  AdOwnerType,
  DiscountType,
  PricingConfigRecord,
  SubscriptionPlanId,
} from '../types';

const STORE_REG_COPY: Record<
  AppLanguage,
  {
    proofReadErr: string;
    proofInvalidErr: string;
    proofTooLargeErr: string;
    proofProcessErr: string;
    errStaffReq: string;
    errOwnerReq: string;
    errSameUserId: string;
    errReservedId: string;
    errSubmitFail: string;
    titleDev: string;
    titleSales: string;
    descDev: string;
    descSales: string;
    closeAria: string;
    sec1Title: string;
    storeNameLabel: string;
    storeNamePh: string;
    staffIdLabel: string;
    staffIdPh: string;
    staffPassLabel: string;
    min4CharPh: string;
    sec2Title: string;
    ownerIdLabel: string;
    ownerIdPh: string;
    ownerPassLabel: string;
    sec3Title: string;
    storePromoActive: (val: string) => string;
    activeMonths: (m: number) => string;
    sec4Title: string;
    adPromoActive: (val: string) => string;
    adStoreTitle: string;
    adStoreDesc: string;
    adDevTitle: string;
    adDevDesc: string;
    adNoneTitle: string;
    adNoneDesc: string;
    sec5Title: string;
    discountTypeLabel: string;
    discountNone: string;
    discountPercent: string;
    discountNominal: string;
    discountValPercent: string;
    discountValNominal: string;
    discountValDefault: string;
    discountPhPercent: string;
    discountPhNominal: string;
    paymentNoteLabel: string;
    paymentNotePh: string;
    proofPhotoLabel: string;
    processingBtn: string;
    uploadProofBtn: string;
    deletePhotoBtn: string;
    proofPreviewAlt: string;
    sec6Title: string;
    summaryStorePlan: (label: string) => string;
    summaryAdLabel: string;
    summaryAdStore: (m: number) => string;
    summaryAdDev: string;
    summaryAdNone: string;
    summarySubtotal: string;
    summaryExtraDiscount: (val: string) => string;
    summaryFinalTotal: string;
    cancelBtn: string;
    submittingDevBtn: string;
    submittingSalesBtn: string;
    submitDevBtn: string;
    submitSalesBtn: string;
  }
> = {
  id: {
    proofReadErr: 'Gagal membaca file gambar bukti pembayaran.',
    proofInvalidErr: 'Format gambar bukti pembayaran tidak valid.',
    proofTooLargeErr: 'Ukuran gambar terlalu besar setelah kompresi. Pilih foto yang lebih ringan.',
    proofProcessErr: 'Gagal memproses gambar bukti pembayaran.',
    errStaffReq:
      'Nama toko, User ID pegawai (min. 2 karakter), dan password pegawai (min. 4 karakter) wajib diisi.',
    errOwnerReq:
      'User ID Menu Owner (min. 2 karakter) dan password Menu Owner (min. 4 karakter) wajib diisi.',
    errSameUserId: 'User ID Menu Pegawai Toko dan User ID Menu Owner tidak boleh sama.',
    errReservedId: 'User ID "280308" dan "trial account" dicadangkan oleh sistem.',
    errSubmitFail: 'Gagal mengirim pendaftaran toko.',
    titleDev: 'Register Toko Pelanggan Baru',
    titleSales: 'Ajukan Pendaftaran Toko Baru',
    descDev:
      'Isi identitas toko, akun Pegawai & Owner, Paket Toko Terdaftar, serta Paket Iklan Berbayar untuk langsung mengaktifkan toko.',
    descSales:
      'Lengkapi data toko, kredensial awal Owner & Pegawai, serta pilihan paket. Pengajuan akan masuk ke antrean Pengembang untuk disetujui.',
    closeAria: 'Tutup form pendaftaran',
    sec1Title: '1. Data Toko & Akun Pegawai Toko',
    storeNameLabel: 'Nama Toko *',
    storeNamePh: 'Contoh: Toko Bayi Ceria',
    staffIdLabel: 'User ID Menu Pegawai Toko *',
    staffIdPh: 'Contoh: ceria01',
    staffPassLabel: 'Password Menu Pegawai Toko *',
    min4CharPh: 'Minimal 4 karakter',
    sec2Title: '2. Kredensial Awal Menu Owner (Dashboard Pemilik Toko)',
    ownerIdLabel: 'User ID Menu Owner *',
    ownerIdPh: 'Contoh: owner_ceria',
    ownerPassLabel: 'Password Menu Owner *',
    sec3Title: '3. Paket Toko Terdaftar (Langganan)',
    storePromoActive: (val) => `Promo Paket Toko Aktif (${val})`,
    activeMonths: (m) => `Masa aktif ${m} bulan`,
    sec4Title: '4. Paket Iklan Berbayar',
    adPromoActive: (val) => `Promo Iklan Aktif (${val})`,
    adStoreTitle: 'Iklan Toko',
    adStoreDesc: 'Toko mengelola sendiri 10 video & 10 banner di Portal Pegawai (3/6/12 bln).',
    adDevTitle: 'Iklan Pengembang',
    adDevDesc: 'Menampilkan 10 video & 10 banner yang dikelola langsung oleh Pengembang.',
    adNoneTitle: 'Tanpa Paket Iklan',
    adNoneDesc: 'Toko aktif tanpa slot iklan promosi tambahan saat ini.',
    sec5Title: '5. Tambahan Diskon Khusus (Opsional)',
    discountTypeLabel: 'Jenis Diskon',
    discountNone: 'Tanpa Diskon Tambahan',
    discountPercent: 'Diskon Persen (%)',
    discountNominal: 'Potongan Nominal (Rp)',
    discountValPercent: 'Nilai Diskon (%)',
    discountValNominal: 'Potongan Harga (Rp)',
    discountValDefault: 'Nilai Diskon',
    discountPhPercent: 'cth: 10',
    discountPhNominal: 'cth: 100000',
    paymentNoteLabel: 'Catatan Pembayaran',
    paymentNotePh: 'Contoh: Transfer BCA Rp 450.000 a.n. Bunda Ceria (Lunas)',
    proofPhotoLabel: 'Foto Bukti Pembayaran (Opsional)',
    processingBtn: 'Memproses...',
    uploadProofBtn: 'Unggah Bukti Transfer',
    deletePhotoBtn: 'Hapus Foto',
    proofPreviewAlt: 'Pratinjau bukti pembayaran',
    sec6Title: 'Ringkasan Paket & Total Biaya',
    summaryStorePlan: (label) => `Paket Toko (${label})`,
    summaryAdLabel: 'Paket Iklan',
    summaryAdStore: (m) => `Iklan Toko ${m} bln`,
    summaryAdDev: 'Iklan Pengembang',
    summaryAdNone: 'Tanpa Iklan',
    summarySubtotal: 'Subtotal',
    summaryExtraDiscount: (val) => `Tambahan Diskon (${val})`,
    summaryFinalTotal: 'Total Biaya Akhir',
    cancelBtn: 'Batal',
    submittingDevBtn: 'Mendaftarkan & Mengaktifkan...',
    submittingSalesBtn: 'Mengirim Pengajuan...',
    submitDevBtn: 'Daftarkan & Aktifkan Toko',
    submitSalesBtn: 'Kirim Pengajuan Toko',
  },
  zh: {
    proofReadErr: '读取付款凭证图片失败。',
    proofInvalidErr: '付款凭证图片格式无效。',
    proofTooLargeErr: '压缩后图片体积仍过大，请选择更轻量的照片。',
    proofProcessErr: '处理付款凭证图片失败。',
    errStaffReq: '必须填写门店名称、店员账号（至少2个字符）和店员密码（至少4个字符）。',
    errOwnerReq: '必须填写店主账号（至少2个字符）和店主密码（至少4个字符）。',
    errSameUserId: '店员菜单账号与店主菜单账号不能相同。',
    errReservedId: '账号 "280308" 和 "trial account" 为系统保留账号。',
    errSubmitFail: '提交门店注册失败。',
    titleDev: '注册新客户门店',
    titleSales: '提交新门店注册申请',
    descDev: '填写门店信息、店员与店主账号、门店订阅套餐及付费广告套餐以立即激活门店。',
    descSales: '完善门店资料、店主与店员初始凭证及套餐选择。提交后将进入开发者审批队列。',
    closeAria: '关闭注册表单',
    sec1Title: '1. 门店资料与店员账号',
    storeNameLabel: '门店名称 *',
    storeNamePh: '例如：欢欣母婴店',
    staffIdLabel: '店员菜单 User ID *',
    staffIdPh: '例如：ceria01',
    staffPassLabel: '店员菜单密码 *',
    min4CharPh: '至少 4 个字符',
    sec2Title: '2. 店主菜单初始凭证（店主数据分析仪表盘）',
    ownerIdLabel: '店主菜单 User ID *',
    ownerIdPh: '例如：owner_ceria',
    ownerPassLabel: '店主菜单密码 *',
    sec3Title: '3. 注册门店套餐（订阅）',
    storePromoActive: (val) => `门店套餐促销生效中 (${val})`,
    activeMonths: (m) => `有效期 ${m} 个月`,
    sec4Title: '4. 付费广告套餐',
    adPromoActive: (val) => `广告促销生效中 (${val})`,
    adStoreTitle: '门店自管广告',
    adStoreDesc: '门店在员工后台自行管理 10 个视频和 10 张横幅（3/6/12 个月）。',
    adDevTitle: '开发者广告',
    adDevDesc: '展示由开发者直接管理的 10 个视频与 10 张横幅广告。',
    adNoneTitle: '无广告套餐',
    adNoneDesc: '门店激活，暂不启用额外促销广告位。',
    sec5Title: '5. 额外专属折扣（可选）',
    discountTypeLabel: '折扣类型',
    discountNone: '无额外折扣',
    discountPercent: '百分比折扣 (%)',
    discountNominal: '固定金额减免 (Rp)',
    discountValPercent: '折扣比例 (%)',
    discountValNominal: '减免金额 (Rp)',
    discountValDefault: '折扣数值',
    discountPhPercent: '例：10',
    discountPhNominal: '例：100000',
    paymentNoteLabel: '付款备注',
    paymentNotePh: '例如：BCA 转账 Rp 450.000 户名 Bunda Ceria（已付清）',
    proofPhotoLabel: '付款凭证照片（可选）',
    processingBtn: '处理中...',
    uploadProofBtn: '上传转账凭证',
    deletePhotoBtn: '删除照片',
    proofPreviewAlt: '付款凭证预览',
    sec6Title: '套餐汇总与总费用',
    summaryStorePlan: (label) => `门店套餐 (${label})`,
    summaryAdLabel: '广告套餐',
    summaryAdStore: (m) => `门店广告 ${m} 个月`,
    summaryAdDev: '开发者广告',
    summaryAdNone: '无广告',
    summarySubtotal: '小计',
    summaryExtraDiscount: (val) => `额外折扣 (${val})`,
    summaryFinalTotal: '最终总费用',
    cancelBtn: '取消',
    submittingDevBtn: '正在注册并激活...',
    submittingSalesBtn: '正在提交申请...',
    submitDevBtn: '注册并激活门店',
    submitSalesBtn: '提交门店申请',
  },
  en: {
    proofReadErr: 'Failed to read payment proof image file.',
    proofInvalidErr: 'Invalid payment proof image format.',
    proofTooLargeErr: 'Image size is still too large after compression. Please pick a smaller photo.',
    proofProcessErr: 'Failed to process payment proof image.',
    errStaffReq:
      'Store name, staff User ID (min. 2 chars), and staff password (min. 4 chars) are required.',
    errOwnerReq:
      'Owner Menu User ID (min. 2 chars) and Owner Menu password (min. 4 chars) are required.',
    errSameUserId: 'Staff Menu User ID and Owner Menu User ID cannot be the same.',
    errReservedId: 'User IDs "280308" and "trial account" are reserved by the system.',
    errSubmitFail: 'Failed to submit store registration.',
    titleDev: 'Register New Customer Store',
    titleSales: 'Submit New Store Registration',
    descDev:
      'Fill in store identity, Staff & Owner accounts, Registered Store Plan, and Paid Ad Plan to activate the store immediately.',
    descSales:
      'Complete store details, initial Owner & Staff credentials, and plan options. Your submission enters the Developer approval queue.',
    closeAria: 'Close registration form',
    sec1Title: '1. Store Details & Store Staff Account',
    storeNameLabel: 'Store Name *',
    storeNamePh: 'e.g. Ceria Baby Store',
    staffIdLabel: 'Store Staff Menu User ID *',
    staffIdPh: 'e.g. ceria01',
    staffPassLabel: 'Store Staff Menu Password *',
    min4CharPh: 'Minimum 4 characters',
    sec2Title: '2. Initial Owner Menu Credentials (Store Owner Dashboard)',
    ownerIdLabel: 'Owner Menu User ID *',
    ownerIdPh: 'e.g. owner_ceria',
    ownerPassLabel: 'Owner Menu Password *',
    sec3Title: '3. Registered Store Plan (Subscription)',
    storePromoActive: (val) => `Store Plan Promo Active (${val})`,
    activeMonths: (m) => `Valid for ${m} months`,
    sec4Title: '4. Paid Advertising Plan',
    adPromoActive: (val) => `Ad Promo Active (${val})`,
    adStoreTitle: 'Store Ads',
    adStoreDesc: 'Store manages 10 videos & 10 banners in Staff Portal (3/6/12 mos).',
    adDevTitle: 'Developer Ads',
    adDevDesc: 'Displays 10 videos & 10 banners managed directly by the Developer.',
    adNoneTitle: 'No Ad Plan',
    adNoneDesc: 'Store active without extra promotional ad slots at this time.',
    sec5Title: '5. Extra Custom Discount (Optional)',
    discountTypeLabel: 'Discount Type',
    discountNone: 'No Extra Discount',
    discountPercent: 'Percentage Discount (%)',
    discountNominal: 'Fixed Deduction (Rp)',
    discountValPercent: 'Discount Value (%)',
    discountValNominal: 'Price Deduction (Rp)',
    discountValDefault: 'Discount Value',
    discountPhPercent: 'e.g. 10',
    discountPhNominal: 'e.g. 100000',
    paymentNoteLabel: 'Payment Note',
    paymentNotePh: 'e.g. Bank transfer BCA Rp 450.000 (Paid in full)',
    proofPhotoLabel: 'Payment Proof Photo (Optional)',
    processingBtn: 'Processing...',
    uploadProofBtn: 'Upload Transfer Proof',
    deletePhotoBtn: 'Remove Photo',
    proofPreviewAlt: 'Payment proof preview',
    sec6Title: 'Plan Summary & Total Cost',
    summaryStorePlan: (label) => `Store Plan (${label})`,
    summaryAdLabel: 'Ad Plan',
    summaryAdStore: (m) => `Store Ads ${m} mos`,
    summaryAdDev: 'Developer Ads',
    summaryAdNone: 'No Ads',
    summarySubtotal: 'Subtotal',
    summaryExtraDiscount: (val) => `Extra Discount (${val})`,
    summaryFinalTotal: 'Final Total Cost',
    cancelBtn: 'Cancel',
    submittingDevBtn: 'Registering & Activating...',
    submittingSalesBtn: 'Submitting Request...',
    submitDevBtn: 'Register & Activate Store',
    submitSalesBtn: 'Submit Store Request',
  },
  pt: {
    proofReadErr: 'Falha ao ler a imagem do comprovativo de pagamento.',
    proofInvalidErr: 'Formato de imagem do comprovativo inválido.',
    proofTooLargeErr: 'Imagem demasiado grande após compressão. Escolha uma foto mais leve.',
    proofProcessErr: 'Falha ao processar a imagem do comprovativo.',
    errStaffReq:
      'Nome da loja, User ID de funcionário (mín. 2 car.) e palavra-passe (mín. 4 car.) são obrigatórios.',
    errOwnerReq:
      'User ID do Menu Proprietário (mín. 2 car.) e palavra-passe (mín. 4 car.) são obrigatórios.',
    errSameUserId: 'O User ID de Funcionário e o de Proprietário não podem ser iguais.',
    errReservedId: 'Os User IDs "280308" e "trial account" estão reservados pelo sistema.',
    errSubmitFail: 'Falha ao enviar o registo da loja.',
    titleDev: 'Registar Nova Loja Cliente',
    titleSales: 'Submeter Novo Pedido de Loja',
    descDev:
      'Preencha os dados da loja, contas de Funcionário e Proprietário, Plano da Loja e Plano de Anúncios para ativar de imediato.',
    descSales:
      'Preencha os dados da loja, credenciais iniciais e pacotes. O pedido entra na fila do Programador para aprovação.',
    closeAria: 'Fechar formulário de registo',
    sec1Title: '1. Dados da Loja e Conta de Funcionário',
    storeNameLabel: 'Nome da Loja *',
    storeNamePh: 'Ex.: Loja Bebé Ceria',
    staffIdLabel: 'User ID Menu Funcionário *',
    staffIdPh: 'Ex.: ceria01',
    staffPassLabel: 'Palavra-passe Menu Funcionário *',
    min4CharPh: 'Mínimo 4 caracteres',
    sec2Title: '2. Credenciais Iniciais do Proprietário (Painel da Loja)',
    ownerIdLabel: 'User ID Menu Proprietário *',
    ownerIdPh: 'Ex.: owner_ceria',
    ownerPassLabel: 'Palavra-passe Menu Proprietário *',
    sec3Title: '3. Plano da Loja Registada (Subscrição)',
    storePromoActive: (val) => `Promoção de Plano Ativa (${val})`,
    activeMonths: (m) => `Validade ${m} meses`,
    sec4Title: '4. Plano de Anúncios Pagos',
    adPromoActive: (val) => `Promoção de Anúncios Ativa (${val})`,
    adStoreTitle: 'Anúncios da Loja',
    adStoreDesc: 'A loja gere 10 vídeos e 10 banners no Portal de Funcionários (3/6/12 meses).',
    adDevTitle: 'Anúncios do Programador',
    adDevDesc: 'Exibe 10 vídeos e 10 banners geridos diretamente pelo Programador.',
    adNoneTitle: 'Sem Plano de Anúncios',
    adNoneDesc: 'Loja ativa sem espaços publicitários adicionais de momento.',
    sec5Title: '5. Desconto Especial Adicional (Opcional)',
    discountTypeLabel: 'Tipo de Desconto',
    discountNone: 'Sem Desconto Adicional',
    discountPercent: 'Desconto Percentual (%)',
    discountNominal: 'Desconto Fixo (Rp)',
    discountValPercent: 'Valor do Desconto (%)',
    discountValNominal: 'Redução de Preço (Rp)',
    discountValDefault: 'Valor do Desconto',
    discountPhPercent: 'ex.: 10',
    discountPhNominal: 'ex.: 100000',
    paymentNoteLabel: 'Nota de Pagamento',
    paymentNotePh: 'Ex.: Transferência BCA Rp 450.000 (Liquidado)',
    proofPhotoLabel: 'Foto do Comprovativo (Opcional)',
    processingBtn: 'A processar...',
    uploadProofBtn: 'Carregar Comprovativo',
    deletePhotoBtn: 'Remover Foto',
    proofPreviewAlt: 'Pré-visualização do comprovativo',
    sec6Title: 'Resumo do Pacote e Total',
    summaryStorePlan: (label) => `Plano da Loja (${label})`,
    summaryAdLabel: 'Plano de Anúncios',
    summaryAdStore: (m) => `Anúncios Loja ${m} meses`,
    summaryAdDev: 'Anúncios Programador',
    summaryAdNone: 'Sem Anúncios',
    summarySubtotal: 'Subtotal',
    summaryExtraDiscount: (val) => `Desconto Adicional (${val})`,
    summaryFinalTotal: 'Custo Total Final',
    cancelBtn: 'Cancelar',
    submittingDevBtn: 'A registar e ativar...',
    submittingSalesBtn: 'A enviar pedido...',
    submitDevBtn: 'Registar e Ativar Loja',
    submitSalesBtn: 'Enviar Pedido de Loja',
  },
  ms: {
    proofReadErr: 'Gagal membaca fail gambar bukti pembayaran.',
    proofInvalidErr: 'Format gambar bukti pembayaran tidak sah.',
    proofTooLargeErr: 'Saiz gambar terlalu besar selepas pemampatan. Pilih foto yang lebih ringan.',
    proofProcessErr: 'Gagal memproses gambar bukti pembayaran.',
    errStaffReq:
      'Nama kedai, ID Pengguna staf (min. 2 aksara), dan kata laluan staf (min. 4 aksara) wajib diisi.',
    errOwnerReq:
      'ID Pengguna Menu Pemilik (min. 2 aksara) dan kata laluan Menu Pemilik (min. 4 aksara) wajib diisi.',
    errSameUserId: 'ID Pengguna Menu Staf Kedai dan Menu Pemilik tidak boleh sama.',
    errReservedId: 'ID Pengguna "280308" dan "trial account" dikhaskan oleh sistem.',
    errSubmitFail: 'Gagal menghantar pendaftaran kedai.',
    titleDev: 'Daftar Kedai Pelanggan Baharu',
    titleSales: 'Mohon Pendaftaran Kedai Baharu',
    descDev:
      'Isi identiti kedai, akaun Staf & Pemilik, Pakej Kedai Berdaftar, serta Pakej Iklan Berbayar untuk mengaktifkan kedai terus.',
    descSales:
      'Lengkapkan data kedai, kelayakan awal Pemilik & Staf, serta pilihan pakej. Permohonan akan masuk ke giliran Pembangun untuk kelulusan.',
    closeAria: 'Tutup borang pendaftaran',
    sec1Title: '1. Data Kedai & Akaun Staf Kedai',
    storeNameLabel: 'Nama Kedai *',
    storeNamePh: 'Contoh: Kedai Bayi Ceria',
    staffIdLabel: 'ID Pengguna Menu Staf Kedai *',
    staffIdPh: 'Contoh: ceria01',
    staffPassLabel: 'Kata Laluan Menu Staf Kedai *',
    min4CharPh: 'Minimum 4 aksara',
    sec2Title: '2. Kelayakan Awal Menu Pemilik (Papan Pemuka Pemilik)',
    ownerIdLabel: 'ID Pengguna Menu Pemilik *',
    ownerIdPh: 'Contoh: owner_ceria',
    ownerPassLabel: 'Kata Laluan Menu Pemilik *',
    sec3Title: '3. Pakej Kedai Berdaftar (Langganan)',
    storePromoActive: (val) => `Promo Pakej Kedai Aktif (${val})`,
    activeMonths: (m) => `Tempoh sah ${m} bulan`,
    sec4Title: '4. Pakej Iklan Berbayar',
    adPromoActive: (val) => `Promo Iklan Aktif (${val})`,
    adStoreTitle: 'Iklan Kedai',
    adStoreDesc: 'Kedai mengurus sendiri 10 video & 10 sepanduk di Portal Staf (3/6/12 bln).',
    adDevTitle: 'Iklan Pembangun',
    adDevDesc: 'Memaparkan 10 video & 10 sepanduk yang diurus terus oleh Pembangun.',
    adNoneTitle: 'Tanpa Pakej Iklan',
    adNoneDesc: 'Kedai aktif tanpa slot iklan promosi tambahan buat masa ini.',
    sec5Title: '5. Diskaun Khas Tambahan (Pilihan)',
    discountTypeLabel: 'Jenis Diskaun',
    discountNone: 'Tanpa Diskaun Tambahan',
    discountPercent: 'Diskaun Peratus (%)',
    discountNominal: 'Potongan Nominal (Rp)',
    discountValPercent: 'Nilai Diskaun (%)',
    discountValNominal: 'Potongan Harga (Rp)',
    discountValDefault: 'Nilai Diskaun',
    discountPhPercent: 'cth: 10',
    discountPhNominal: 'cth: 100000',
    paymentNoteLabel: 'Catatan Pembayaran',
    paymentNotePh: 'Contoh: Pindahan BCA Rp 450.000 a.n. Bunda Ceria (Lunas)',
    proofPhotoLabel: 'Foto Bukti Pembayaran (Pilihan)',
    processingBtn: 'Memproses...',
    uploadProofBtn: 'Muat Naik Bukti Pindahan',
    deletePhotoBtn: 'Padam Foto',
    proofPreviewAlt: 'Pratonton bukti pembayaran',
    sec6Title: 'Ringkasan Pakej & Jumlah Kos',
    summaryStorePlan: (label) => `Pakej Kedai (${label})`,
    summaryAdLabel: 'Pakej Iklan',
    summaryAdStore: (m) => `Iklan Kedai ${m} bln`,
    summaryAdDev: 'Iklan Pembangun',
    summaryAdNone: 'Tanpa Iklan',
    summarySubtotal: 'Jumlah Kecil',
    summaryExtraDiscount: (val) => `Diskaun Tambahan (${val})`,
    summaryFinalTotal: 'Jumlah Kos Akhir',
    cancelBtn: 'Batal',
    submittingDevBtn: 'Mendaftar & Mengaktifkan...',
    submittingSalesBtn: 'Menghantar Permohonan...',
    submitDevBtn: 'Daftar & Aktifkan Kedai',
    submitSalesBtn: 'Hantar Permohonan Kedai',
  },
};

export interface UnifiedStoreRegistrationPayload {
  storeName: string;
  staffUserId: string;
  staffPassword: string;
  ownerUserId: string;
  ownerPassword: string;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionBasePrice: number;
  subscriptionPrice: number;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adBasePrice: number;
  adPrice: number;
  discountType: DiscountType;
  discountValue: number;
  finalTotalPrice: number;
  paymentNote: string;
  paymentProofUrl: string;
}

interface StoreRegistrationFormProps {
  mode: 'developer' | 'sales';
  pricingConfig?: PricingConfigRecord | null;
  submitting?: boolean;
  onCancel?: () => void;
  onSubmit: (payload: UnifiedStoreRegistrationPayload) => Promise<void> | void;
}

async function compressProofImageFile(
  file: File,
  errMessages: { read: string; invalid: string; tooLarge: string }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(errMessages.read));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error(errMessages.invalid));
      img.onload = () => {
        const attempts = [
          { maxDim: 900, quality: 0.72 },
          { maxDim: 680, quality: 0.6 },
          { maxDim: 480, quality: 0.48 },
        ];
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', attempt.quality);
          if (compressed.length <= 210_000) {
            resolve(compressed);
            return;
          }
        }
        reject(new Error(errMessages.tooLarge));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const StoreRegistrationForm: React.FC<StoreRegistrationFormProps> = ({
  mode,
  pricingConfig,
  submitting = false,
  onCancel,
  onSubmit,
}) => {
  const { language, tr, getPlanLabel } = useI18n();
  const copy = STORE_REG_COPY[language] || STORE_REG_COPY.id;
  const effectivePricing = pricingConfig || DEFAULT_PRICING_CONFIG;

  const storePlanOptions = useMemo(
    () => buildSubscriptionPlanOptions(effectivePricing),
    [effectivePricing]
  );
  const adPlanOptions = useMemo(
    () => buildAdPlanOptions(effectivePricing),
    [effectivePricing]
  );

  const [storeName, setStoreName] = useState('');
  const [staffUserId, setStaffUserId] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [ownerUserId, setOwnerUserId] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlanId>('3_months');
  const [adMode, setAdMode] = useState<AdOwnerType>('developer');
  const [adPlan, setAdPlan] = useState<SubscriptionPlanId>('3_months');

  const [discountType, setDiscountType] = useState<DiscountType>('none');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [proofBusy, setProofBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedStorePlan =
    storePlanOptions.find((p) => p.id === subscriptionPlan) || storePlanOptions[0];
  const selectedAdPlan =
    adMode === 'store'
      ? adPlanOptions.find((p) => p.id === adPlan) || adPlanOptions[0]
      : null;

  const subtotalPrice = selectedStorePlan.price + (selectedAdPlan ? selectedAdPlan.price : 0);
  const parsedDiscountVal = Math.max(
    0,
    Math.round(Number(discountValueInput.replace(/[^0-9]/g, '')) || 0)
  );
  const clampedDiscountVal =
    discountType === 'percent' ? Math.min(100, parsedDiscountVal) : parsedDiscountVal;
  const finalTotalPrice = applyDiscountToAmount(
    subtotalPrice,
    discountType,
    clampedDiscountVal
  );
  const extraDiscountAmount = Math.max(0, subtotalPrice - finalTotalPrice);

  const handleProofFileChange = async (file?: File) => {
    if (!file) return;
    setFormError('');
    setProofBusy(true);
    try {
      const compressed = await compressProofImageFile(file, {
        read: copy.proofReadErr,
        invalid: copy.proofInvalidErr,
        tooLarge: copy.proofTooLargeErr,
      });
      setPaymentProofUrl(compressed);
    } catch (err: unknown) {
      setFormError(
        tr(err instanceof Error ? err.message : copy.proofProcessErr)
      );
    } finally {
      setProofBusy(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = storeName.trim();
    const cleanStaffId = staffUserId.trim();
    const cleanStaffPass = staffPassword.trim();
    const cleanOwnerId = ownerUserId.trim();
    const cleanOwnerPass = ownerPassword.trim();

    if (!cleanName || cleanStaffId.length < 2 || cleanStaffPass.length < 4) {
      setFormError(copy.errStaffReq);
      return;
    }
    if (cleanOwnerId.length < 2 || cleanOwnerPass.length < 4) {
      setFormError(copy.errOwnerReq);
      return;
    }
    if (cleanStaffId.toLowerCase() === cleanOwnerId.toLowerCase()) {
      setFormError(copy.errSameUserId);
      return;
    }
    const reserved = new Set(['280308', 'trial account']);
    if (
      reserved.has(cleanStaffId.toLowerCase()) ||
      reserved.has(cleanOwnerId.toLowerCase())
    ) {
      setFormError(copy.errReservedId);
      return;
    }

    try {
      await onSubmit({
        storeName: cleanName,
        staffUserId: cleanStaffId,
        staffPassword: cleanStaffPass,
        ownerUserId: cleanOwnerId,
        ownerPassword: cleanOwnerPass,
        subscriptionPlan: selectedStorePlan.id,
        subscriptionBasePrice: selectedStorePlan.basePrice,
        subscriptionPrice: selectedStorePlan.price,
        adMode,
        adPlan: adMode === 'store' ? selectedAdPlan?.id || '3_months' : null,
        adBasePrice: selectedAdPlan ? selectedAdPlan.basePrice : 0,
        adPrice: selectedAdPlan ? selectedAdPlan.price : 0,
        discountType,
        discountValue: discountType === 'none' ? 0 : clampedDiscountVal,
        finalTotalPrice,
        paymentNote: paymentNote.trim(),
        paymentProofUrl,
      });
    } catch (err: unknown) {
      setFormError(
        tr(err instanceof Error ? err.message : copy.errSubmitFail)
      );
    }
  };

  return (
    <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-7 space-y-6 shadow-[0_14px_36px_rgba(148,163,184,0.18)] animate-pastel-enter">
      <div className="flex items-start justify-between gap-3 border-b border-sky-100 pb-4">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#0284C7] shrink-0" />
            {mode === 'developer' ? copy.titleDev : copy.titleSales}
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed">
            {mode === 'developer' ? copy.descDev : copy.descSales}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
            aria-label={copy.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {formError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
          {formError}
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-6">
        {/* 1. Identitas Toko & Akun Pegawai */}
        <div className="space-y-3">
          <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide">
            {copy.sec1Title}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.storeNameLabel}
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder={copy.storeNamePh}
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.staffIdLabel}
              </label>
              <input
                type="text"
                required
                value={staffUserId}
                onChange={(e) => setStaffUserId(e.target.value)}
                placeholder={copy.staffIdPh}
                autoCapitalize="none"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm font-mono bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.staffPassLabel}
              </label>
              <input
                type="text"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder={copy.min4CharPh}
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] text-sm font-mono bg-[#F8FAFC] focus:bg-white text-[#1E293B] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2. Akun Khusus Menu Owner */}
        <div className="rounded-3xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-3">
          <p className="text-xs font-extrabold text-[#0369A1]">
            {copy.sec2Title}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.ownerIdLabel}
              </label>
              <input
                type="text"
                required
                value={ownerUserId}
                onChange={(e) => setOwnerUserId(e.target.value)}
                placeholder={copy.ownerIdPh}
                autoCapitalize="none"
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.ownerPassLabel}
              </label>
              <input
                type="text"
                required
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder={copy.min4CharPh}
                className="w-full min-h-[46px] px-4 rounded-full border-2 border-sky-200 focus:border-[#38BDF8] bg-white text-[#1E293B] text-sm font-mono focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 3. Paket Toko Terdaftar */}
        <div className="space-y-3">
          {(() => {
            const activeStorePromos = storePlanOptions.filter(
              (p) => p.discountEnabled && p.price < p.basePrice
            );
            const promoBadgeText =
              activeStorePromos.length === 1
                ? activeStorePromos[0].discountType === 'percent'
                  ? `${activeStorePromos[0].discountValue}%`
                  : formatRupiah(activeStorePromos[0].discountAmount)
                : activeStorePromos.length > 1
                  ? `${activeStorePromos.length}x`
                  : '';
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#0284C7]" />
                  {copy.sec3Title}
                </h4>
                {activeStorePromos.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                    <Sparkles className="w-3 h-3" />
                    {copy.storePromoActive(promoBadgeText)}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {storePlanOptions.map((plan) => {
              const selected = subscriptionPlan === plan.id;
              const hasPromo = plan.discountEnabled && plan.price < plan.basePrice;
              const displayLabel = plan.hasCustomName
                ? plan.label
                : getPlanLabel(plan.id, plan.label);
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSubscriptionPlan(plan.id)}
                  className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[126px] btn-pastel-spring ${
                    selected
                      ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70 shadow-sm'
                      : 'border-sky-200 bg-white hover:border-sky-300 hover:bg-[#F0F9FF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display font-extrabold text-[#1E293B] text-base leading-snug">
                      {displayLabel}
                    </span>
                    {selected && <CheckCircle2 className="w-5 h-5 text-[#0284C7] shrink-0" />}
                  </div>
                  <div className="mt-2">
                    {hasPromo && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-mono text-slate-400 line-through">
                          {formatRupiah(plan.basePrice)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                          {plan.discountType === 'percent'
                            ? `-${plan.discountValue}%`
                            : `-${formatRupiah(plan.discountAmount)}`}
                        </span>
                      </div>
                    )}
                    <p className="font-mono text-xl font-extrabold text-[#0369A1] tabular-nums">
                      {plan.priceLabel}
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      {copy.activeMonths(plan.months)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Paket Iklan Berbayar */}
        <div className="space-y-3">
          {(() => {
            const activeAdPromos = adPlanOptions.filter(
              (p) => p.discountEnabled && p.price < p.basePrice
            );
            const adBadgeText =
              activeAdPromos.length === 1
                ? activeAdPromos[0].discountType === 'percent'
                  ? `${activeAdPromos[0].discountValue}%`
                  : formatRupiah(activeAdPromos[0].discountAmount)
                : activeAdPromos.length > 1
                  ? `${activeAdPromos.length}x`
                  : '';
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-extrabold text-[#0369A1] uppercase tracking-wide flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-[#0284C7]" />
                  {copy.sec4Title}
                </h4>
                {activeAdPromos.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold">
                    <Tag className="w-3 h-3" />
                    {copy.adPromoActive(adBadgeText)}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setAdMode('store')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'store'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#0369A1]">
                  {copy.adStoreTitle}
                </span>
                {adMode === 'store' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {copy.adStoreDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAdMode('developer')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'developer'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#1E293B]">
                  {copy.adDevTitle}
                </span>
                {adMode === 'developer' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {copy.adDevDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAdMode('none')}
              className={`text-left p-4 rounded-3xl border-2 transition-all cursor-pointer space-y-1.5 btn-pastel-spring ${
                adMode === 'none'
                  ? 'border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#BAE6FD]/70'
                  : 'border-sky-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-[#475569]">
                  {copy.adNoneTitle}
                </span>
                {adMode === 'none' && <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {copy.adNoneDesc}
              </p>
            </button>
          </div>

          {adMode === 'store' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {adPlanOptions.map((plan) => {
                const selected = adPlan === plan.id;
                const hasPromo = plan.discountEnabled && plan.price < plan.basePrice;
                const displayAdLabel = plan.hasCustomName
                  ? plan.label
                  : getPlanLabel(plan.id, plan.label);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setAdPlan(plan.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between btn-pastel-spring ${
                      selected
                        ? 'border-[#38BDF8] bg-[#F0F9FF] shadow-xs'
                        : 'border-sky-200 bg-white hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display font-bold text-sm text-[#1E293B] leading-snug">
                        {displayAdLabel}
                      </span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0" />}
                    </div>
                    <div className="mt-1.5">
                      {hasPromo && (
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className="text-[11px] font-mono text-slate-400 line-through">
                            {formatRupiah(plan.basePrice)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                            {plan.discountType === 'percent'
                              ? `-${plan.discountValue}%`
                              : `-${formatRupiah(plan.discountAmount)}`}
                          </span>
                        </div>
                      )}
                      <p className="font-mono text-lg font-extrabold text-[#0369A1] tabular-nums">
                        {plan.priceLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Tambahan Diskon & Pembayaran */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-[#F0F9FF]/70 border border-sky-200 p-4 space-y-3">
            <h4 className="font-display text-sm font-extrabold text-[#1E293B] flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-[#0284C7]" />
              {copy.sec5Title}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.discountTypeLabel}
                </label>
                <select
                  value={discountType}
                  onChange={(e) => {
                    const nextType = e.target.value as DiscountType;
                    setDiscountType(nextType);
                    if (nextType === 'none') setDiscountValueInput('');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-full border border-sky-200 bg-white text-sm font-semibold text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value="none">{copy.discountNone}</option>
                  <option value="percent">{copy.discountPercent}</option>
                  <option value="nominal">{copy.discountNominal}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {discountType === 'percent'
                    ? copy.discountValPercent
                    : discountType === 'nominal'
                      ? copy.discountValNominal
                      : copy.discountValDefault}
                </label>
                <input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : 1000000000}
                  disabled={discountType === 'none'}
                  value={discountValueInput}
                  onChange={(e) => setDiscountValueInput(e.target.value)}
                  placeholder={discountType === 'percent' ? copy.discountPhPercent : copy.discountPhNominal}
                  className="w-full min-h-[44px] px-4 rounded-full border border-sky-200 bg-white text-sm font-mono text-[#1E293B] disabled:bg-slate-100 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1">
                {copy.paymentNoteLabel}
              </label>
              <textarea
                rows={2}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder={copy.paymentNotePh}
                className="w-full p-3 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.proofPhotoLabel}
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring">
                  <ImagePlus className="w-4 h-4 text-[#0284C7]" />
                  <span>{proofBusy ? copy.processingBtn : copy.uploadProofBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={proofBusy}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleProofFileChange(f);
                    }}
                  />
                </label>
                {paymentProofUrl && (
                  <button
                    type="button"
                    onClick={() => setPaymentProofUrl('')}
                    className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer btn-pastel-spring"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {copy.deletePhotoBtn}
                  </button>
                )}
              </div>
              {paymentProofUrl && (
                <div className="mt-2.5 rounded-2xl overflow-hidden border border-sky-200 bg-white max-w-[220px] p-1">
                  <img
                    src={paymentProofUrl}
                    alt={copy.proofPreviewAlt}
                    className="w-full h-32 object-contain rounded-xl"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 6. Ringkasan Total Biaya */}
          <div className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border border-sky-200 text-[#1E293B] p-5 flex flex-col justify-between space-y-4 shadow-[0_12px_28px_rgba(148,163,184,0.16)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-sky-200/80 pb-3">
                <Receipt className="w-5 h-5 text-[#0284C7]" />
                <h4 className="font-display font-extrabold text-base text-[#1E293B]">
                  {copy.sec6Title}
                </h4>
              </div>

              <div className="space-y-2 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">
                    {copy.summaryStorePlan(
                      selectedStorePlan.hasCustomName
                        ? selectedStorePlan.label
                        : getPlanLabel(selectedStorePlan.id, selectedStorePlan.label)
                    )}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {formatRupiah(selectedStorePlan.price)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">
                    {copy.summaryAdLabel} (
                    {adMode === 'store' && selectedAdPlan
                      ? selectedAdPlan.hasCustomName
                        ? selectedAdPlan.label
                        : copy.summaryAdStore(selectedAdPlan.months)
                      : adMode === 'developer'
                        ? copy.summaryAdDev
                        : copy.summaryAdNone}
                    )
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {selectedAdPlan ? formatRupiah(selectedAdPlan.price) : 'Rp 0'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-sky-200/80">
                  <span className="text-[#475569]">{copy.summarySubtotal}</span>
                  <span className="font-mono font-bold tabular-nums text-[#1E293B]">
                    {formatRupiah(subtotalPrice)}
                  </span>
                </div>
                {extraDiscountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700">
                    <span>
                      {copy.summaryExtraDiscount(
                        discountType === 'percent'
                          ? `${clampedDiscountVal}%`
                          : formatRupiah(clampedDiscountVal)
                      )}
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      -{formatRupiah(extraDiscountAmount)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white/85 border border-sky-200 p-4 shadow-xs">
              <p className="text-xs text-[#475569] font-semibold">{copy.summaryFinalTotal}</p>
              <p className="font-mono text-2xl sm:text-3xl font-black text-[#0369A1] tabular-nums mt-0.5">
                {formatRupiah(finalTotalPrice)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end gap-3 pt-2 border-t border-sky-100">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold inline-flex items-center justify-center cursor-pointer btn-pastel-spring"
            >
              {copy.cancelBtn}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || proofBusy}
            className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold inline-flex items-center justify-center cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(253,230,138,0.45)] btn-pastel-spring"
          >
            {submitting
              ? mode === 'developer'
                ? copy.submittingDevBtn
                : copy.submittingSalesBtn
              : mode === 'developer'
                ? copy.submitDevBtn
                : copy.submitSalesBtn}
          </button>
        </div>
      </form>
    </div>
  );
};
