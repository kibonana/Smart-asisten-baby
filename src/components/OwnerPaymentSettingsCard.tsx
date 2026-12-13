import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Banknote,
  Building2,
  CheckCircle2,
  Loader2,
  QrCode,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';
import {
  defaultStorePaymentSettingsClient,
  subscribeStorePaymentSettingsInFirestore,
} from '../services/firestoreSync';
import { OwnerAccordionCard } from './OwnerAccordionCard';
import type { StorePaymentSettings, StorePublicInfo } from '../types';

interface OwnerPaymentSettingsCardProps {
  store: StorePublicInfo;
  ownerToken: string;
}

const PAYMENT_SETTINGS_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    trialNote: string;
    cashTitle: string;
    cashDesc: string;
    bankTitle: string;
    bankDesc: string;
    qrisTitle: string;
    qrisDesc: string;
    bankNameLabel: string;
    bankNamePlaceholder: string;
    bankAccLabel: string;
    bankAccPlaceholder: string;
    bankHolderLabel: string;
    bankHolderPlaceholder: string;
    ewalletProviderLabel: string;
    ewalletProviderPlaceholder: string;
    ewalletAccLabel: string;
    ewalletAccPlaceholder: string;
    ewalletNameLabel: string;
    ewalletNamePlaceholder: string;
    qrisMerchantLabel: string;
    qrisMerchantPlaceholder: string;
    qrisPayloadLabel: string;
    qrisPayloadPlaceholder: string;
    qrisImageLabel: string;
    uploadQrisBtn: string;
    removeQrisBtn: string;
    qrisPreviewTitle: string;
    instructionsLabel: string;
    instructionsPlaceholder: string;
    saveBtn: string;
    savingBtn: string;
    activeText: string;
    inactiveText: string;
    errMinOne: string;
    errBankRequired: string;
    errQrisRequired: string;
    errQrisImageTooBig: string;
    savedOk: string;
    saveErr: string;
  }
> = {
  id: {
    title: 'Pengaturan Metode Pembayaran Toko',
    subtitle:
      'Aktifkan metode yang tampil saat konsumen checkout dan lengkapi rekening/QRIS tujuan toko secara real-time.',
    trialNote:
      'Pada mode Trial Account, hanya metode Cash yang aktif. Aktifkan akun toko resmi untuk mengelola Transfer Bank & QRIS.',
    cashTitle: 'Cash (Bayar Tunai di Kasir)',
    cashDesc: 'Konsumen mengirim orderan lalu membayar tunai di kasir toko.',
    bankTitle: 'Transfer Bank',
    bankDesc: 'Tampilkan nomor rekening tujuan toko untuk pembayaran via transfer bank.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Tampilkan QRIS toko atau nomor e-wallet tujuan untuk pembayaran non-tunai.',
    bankNameLabel: 'Nama Bank',
    bankNamePlaceholder: 'Contoh: BCA / Mandiri / BRI / BNI',
    bankAccLabel: 'Nomor Rekening',
    bankAccPlaceholder: 'Contoh: 1234567890',
    bankHolderLabel: 'Atas Nama Pemilik Rekening',
    bankHolderPlaceholder: 'Contoh: Toko Maju Jaya',
    ewalletProviderLabel: 'Penyedia E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Contoh: QRIS / GoPay / OVO / DANA / ShopeePay',
    ewalletAccLabel: 'Nomor E-Wallet (Opsional jika pakai QRIS)',
    ewalletAccPlaceholder: 'Contoh: 081234567890',
    ewalletNameLabel: 'Atas Nama E-Wallet',
    ewalletNamePlaceholder: 'Contoh: Toko Maju Jaya',
    qrisMerchantLabel: 'Nama Merchant QRIS',
    qrisMerchantPlaceholder: 'Contoh: TOKO MAJU JAYA',
    qrisPayloadLabel: 'Kode String QRIS (EMV Payload - Opsional)',
    qrisPayloadPlaceholder: 'Tempel string QRIS statis (00020101...) agar otomatis jadi QR',
    qrisImageLabel: 'Atau Unggah Gambar QRIS Toko (PNG/JPG)',
    uploadQrisBtn: 'Unggah Gambar QRIS',
    removeQrisBtn: 'Hapus Gambar',
    qrisPreviewTitle: 'Pratinjau QRIS Pembayaran',
    instructionsLabel: 'Catatan Pembayaran untuk Konsumen (Opsional)',
    instructionsPlaceholder: 'Contoh: Mohon sertakan kode order di berita transfer atau tunjukkan bukti bayar.',
    saveBtn: 'Simpan Pengaturan Pembayaran',
    savingBtn: 'Menyimpan...',
    activeText: 'Aktif',
    inactiveText: 'Nonaktif',
    errMinOne: 'Minimal satu metode pembayaran harus tetap aktif.',
    errBankRequired: 'Nama bank, nomor rekening, dan atas nama wajib diisi saat Transfer Bank aktif.',
    errQrisRequired: 'Isi nomor E-Wallet, kode payload QRIS, atau unggah gambar QRIS saat E-Wallet/QRIS aktif.',
    errQrisImageTooBig: 'Ukuran gambar QRIS terlalu besar. Gunakan gambar yang lebih kecil.',
    savedOk: 'Pengaturan pembayaran toko berhasil disimpan dan langsung tersinkronisasi real-time.',
    saveErr: 'Gagal menyimpan pengaturan pembayaran toko.',
  },
  en: {
    title: 'Store Payment Method Settings',
    subtitle:
      'Toggle checkout payment options for consumers and configure store bank account or QRIS details in real time.',
    trialNote:
      'In Trial Account mode, only Cash checkout is available. Activate a store plan to manage Bank Transfer & QRIS.',
    cashTitle: 'Cash (Pay at Store Cashier)',
    cashDesc: 'Consumers submit an order and pay in cash at the store counter.',
    bankTitle: 'Bank Transfer',
    bankDesc: 'Show store bank account destination details for online transfers.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Show store QRIS code or e-wallet account for digital payments.',
    bankNameLabel: 'Bank Name',
    bankNamePlaceholder: 'e.g. BCA / Mandiri / BRI',
    bankAccLabel: 'Account Number',
    bankAccPlaceholder: 'e.g. 1234567890',
    bankHolderLabel: 'Account Holder Name',
    bankHolderPlaceholder: 'e.g. Maju Jaya Store',
    ewalletProviderLabel: 'E-Wallet / QRIS Provider',
    ewalletProviderPlaceholder: 'e.g. QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: 'E-Wallet Number (Optional with QRIS)',
    ewalletAccPlaceholder: 'e.g. 081234567890',
    ewalletNameLabel: 'E-Wallet Account Name',
    ewalletNamePlaceholder: 'e.g. Maju Jaya Store',
    qrisMerchantLabel: 'QRIS Merchant Name',
    qrisMerchantPlaceholder: 'e.g. MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS Payload String (Optional)',
    qrisPayloadPlaceholder: 'Paste static QRIS string (00020101...) to render scannable QR',
    qrisImageLabel: 'Or Upload Store QRIS Image (PNG/JPG)',
    uploadQrisBtn: 'Upload QRIS Image',
    removeQrisBtn: 'Remove Image',
    qrisPreviewTitle: 'QRIS Preview',
    instructionsLabel: 'Payment Instructions for Consumers (Optional)',
    instructionsPlaceholder: 'e.g. Please include the order code in your transfer notes.',
    saveBtn: 'Save Payment Settings',
    savingBtn: 'Saving...',
    activeText: 'Active',
    inactiveText: 'Disabled',
    errMinOne: 'At least one payment method must remain enabled.',
    errBankRequired: 'Bank name, account number, and account holder are required when Bank Transfer is active.',
    errQrisRequired: 'Provide an e-wallet number, QRIS string, or upload a QRIS image when E-Wallet/QRIS is active.',
    errQrisImageTooBig: 'QRIS image is too large. Please choose a smaller image.',
    savedOk: 'Store payment settings saved and synced in real time.',
    saveErr: 'Failed to save store payment settings.',
  },
  zh: {
    title: '门店收款方式设置',
    subtitle: '实时开启或关闭顾客结账支付方式，并设置门店收款银行账号或 QRIS 信息。',
    trialNote: '试用账号仅支持现金收款。开通正式门店后即可管理银行转账和 QRIS。',
    cashTitle: '现金（柜台现付）',
    cashDesc: '顾客提交订单后到门店收银台现金付款。',
    bankTitle: '银行转账',
    bankDesc: '展示门店银行收款账号供顾客线上转账。',
    qrisTitle: '电子钱包 / QRIS',
    qrisDesc: '展示门店 QRIS 二维码或电子钱包收款账号。',
    bankNameLabel: '银行名称',
    bankNamePlaceholder: '例如：BCA / Mandiri / BRI',
    bankAccLabel: '银行账号',
    bankAccPlaceholder: '例如：1234567890',
    bankHolderLabel: '户名',
    bankHolderPlaceholder: '例如：Duluin 官方商户',
    ewalletProviderLabel: '电子钱包 / QRIS 渠道',
    ewalletProviderPlaceholder: '例如：QRIS / GoPay / OVO / DANA',
    ewalletAccLabel: '电子钱包账号（如已填 QRIS 可选）',
    ewalletAccPlaceholder: '例如：081234567890',
    ewalletNameLabel: '电子钱包户名',
    ewalletNamePlaceholder: '例如：Duluin 商店',
    qrisMerchantLabel: 'QRIS 商户名称',
    qrisMerchantPlaceholder: '例如：MAJU JAYA STORE',
    qrisPayloadLabel: 'QRIS 字符串内容（可选）',
    qrisPayloadPlaceholder: '粘贴静态 QRIS 字符串 (00020101...) 以生成二维码',
    qrisImageLabel: '或上传门店 QRIS 图片 (PNG/JPG)',
    uploadQrisBtn: '上传 QRIS 图片',
    removeQrisBtn: '删除图片',
    qrisPreviewTitle: 'QRIS 预览',
    instructionsLabel: '给顾客的付款提示（可选）',
    instructionsPlaceholder: '例如：转账请备注订单号。',
    saveBtn: '保存支付设置',
    savingBtn: '保存中...',
    activeText: '已启用',
    inactiveText: '已停用',
    errMinOne: '至少需要保留一种启用的支付方式。',
    errBankRequired: '开启银行转账时，必须填写银行名称、账号和户名。',
    errQrisRequired: '开启电子钱包 / QRIS 时，请填写账号、QRIS 内容或上传 QRIS 图片。',
    errQrisImageTooBig: 'QRIS 图片过大，请上传较小的图片。',
    savedOk: '门店支付设置已保存并实时同步。',
    saveErr: '保存门店支付设置失败。',
  },
  pt: {
    title: 'Configurações de Pagamento da Loja',
    subtitle:
      'Ative os métodos exibidos no checkout e preencha os dados bancários ou QRIS/carteira digital em tempo real.',
    trialNote:
      'No modo Trial Account, apenas o pagamento em dinheiro está disponível.',
    cashTitle: 'Dinheiro (Pagar no Caixa)',
    cashDesc: 'O cliente envia o pedido e paga em dinheiro no caixa da loja.',
    bankTitle: 'Transferência Bancária',
    bankDesc: 'Exibe os dados bancários da loja para transferências.',
    qrisTitle: 'Carteira Digital / QRIS',
    qrisDesc: 'Exibe o QRIS ou conta digital da loja para pagamento online.',
    bankNameLabel: 'Nome do Banco',
    bankNamePlaceholder: 'Ex.: BCA / Mandiri / BRI',
    bankAccLabel: 'Número da Conta',
    bankAccPlaceholder: 'Ex.: 1234567890',
    bankHolderLabel: 'Titular da Conta',
    bankHolderPlaceholder: 'Ex.: Loja Maju Jaya',
    ewalletProviderLabel: 'Provedor E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Ex.: QRIS / GoPay / OVO',
    ewalletAccLabel: 'Número E-Wallet (Opcional com QRIS)',
    ewalletAccPlaceholder: 'Ex.: 081234567890',
    ewalletNameLabel: 'Nome na E-Wallet',
    ewalletNamePlaceholder: 'Ex.: Loja Maju Jaya',
    qrisMerchantLabel: 'Nome Comercial QRIS',
    qrisMerchantPlaceholder: 'Ex.: MAJU JAYA STORE',
    qrisPayloadLabel: 'Texto QRIS EMV (Opcional)',
    qrisPayloadPlaceholder: 'Cole o texto QRIS estático para gerar o QR automaticamente',
    qrisImageLabel: 'Ou envie a imagem QRIS da loja',
    uploadQrisBtn: 'Enviar Imagem QRIS',
    removeQrisBtn: 'Remover Imagem',
    qrisPreviewTitle: 'Prévia QRIS',
    instructionsLabel: 'Instruções ao Consumidor (Opcional)',
    instructionsPlaceholder: 'Ex.: Informe o código do pedido na transferência.',
    saveBtn: 'Salvar Configurações de Pagamento',
    savingBtn: 'Salvando...',
    activeText: 'Ativo',
    inactiveText: 'Desativado',
    errMinOne: 'Pelo menos um método de pagamento deve permanecer ativo.',
    errBankRequired: 'Preencha banco, conta e titular ao ativar Transferência Bancária.',
    errQrisRequired: 'Informe número e-wallet, código QRIS ou imagem QRIS ao ativar E-Wallet/QRIS.',
    errQrisImageTooBig: 'A imagem QRIS é muito grande.',
    savedOk: 'Configurações de pagamento salvas e sincronizadas em tempo real.',
    saveErr: 'Falha ao salvar configurações de pagamento.',
  },
  ms: {
    title: 'Tetapan Kaedah Pembayaran Kedai',
    subtitle:
      'Aktifkan kaedah bayaran yang dipaparkan semasa checkout dan lengkapkan akaun bank atau QRIS kedai secara masa nyata.',
    trialNote:
      'Dalam mod Trial Account, hanya bayaran Tunai dibenarkan. Aktifkan kedai rasmi untuk mengurus Bank & QRIS.',
    cashTitle: 'Tunai / Cash (Bayar di Kaunter)',
    cashDesc: 'Pelanggan menghantar pesanan dan membayar tunai di kaunter kedai.',
    bankTitle: 'Pindahan Bank (Transfer Bank)',
    bankDesc: 'Paparkan nombor akaun bank kedai untuk pembayaran pindahan bank.',
    qrisTitle: 'E-Wallet / QRIS',
    qrisDesc: 'Paparkan QRIS kedai atau nombor e-wallet untuk bayaran tanpa tunai.',
    bankNameLabel: 'Nama Bank',
    bankNamePlaceholder: 'Contoh: Maybank / CIMB / BCA',
    bankAccLabel: 'Nombor Akaun',
    bankAccPlaceholder: 'Contoh: 1234567890',
    bankHolderLabel: 'Nama Pemegang Akaun',
    bankHolderPlaceholder: 'Contoh: Kedai Maju Jaya',
    ewalletProviderLabel: 'Penyedia E-Wallet / QRIS',
    ewalletProviderPlaceholder: 'Contoh: QRIS / DuitNow / Touch n Go / GoPay',
    ewalletAccLabel: 'Nombor E-Wallet (Pilihan jika ada QRIS)',
    ewalletAccPlaceholder: 'Contoh: 0123456789',
    ewalletNameLabel: 'Nama Akaun E-Wallet',
    ewalletNamePlaceholder: 'Contoh: Kedai Maju Jaya',
    qrisMerchantLabel: 'Nama Merchant QRIS',
    qrisMerchantPlaceholder: 'Contoh: KEDAI MAJU JAYA',
    qrisPayloadLabel: 'Teks Payload QRIS (Pilihan)',
    qrisPayloadPlaceholder: 'Tampal teks QRIS statik untuk jana QR automatik',
    qrisImageLabel: 'Atau Muat Naik Gambar QRIS Kedai (PNG/JPG)',
    uploadQrisBtn: 'Muat Naik Gambar QRIS',
    removeQrisBtn: 'Padam Gambar',
    qrisPreviewTitle: 'Pratonton QRIS',
    instructionsLabel: 'Nota Pembayaran Pelanggan (Pilihan)',
    instructionsPlaceholder: 'Contoh: Sila masukkan nombor pesanan pada rujukan bayaran.',
    saveBtn: 'Simpan Tetapan Pembayaran',
    savingBtn: 'Menyimpan...',
    activeText: 'Aktif',
    inactiveText: 'Tidak Aktif',
    errMinOne: 'Sekurang-kurangnya satu kaedah pembayaran mesti aktif.',
    errBankRequired: 'Nama bank, nombor akaun, dan nama pemegang wajib diisi apabila Pindahan Bank aktif.',
    errQrisRequired: 'Isi nombor e-wallet, teks QRIS, atau muat naik gambar QRIS apabila E-Wallet/QRIS aktif.',
    errQrisImageTooBig: 'Saiz gambar QRIS terlalu besar. Pilih gambar yang lebih kecil.',
    savedOk: 'Tetapan pembayaran kedai berjaya disimpan dan disegerakkan secara masa nyata.',
    saveErr: 'Gagal menyimpan tetapan pembayaran kedai.',
  },
};

function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak sah.'));
      img.onload = () => {
        const maxDim = 760;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const jpg = canvas.toDataURL('image/jpeg', 0.82);
        resolve(jpg);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const OwnerPaymentSettingsCard: React.FC<OwnerPaymentSettingsCardProps> = ({
  store,
  ownerToken,
}) => {
  const { language } = useI18n();
  const copy = PAYMENT_SETTINGS_COPY[language] || PAYMENT_SETTINGS_COPY.id;

  const [form, setForm] = useState<StorePaymentSettings>(() =>
    defaultStorePaymentSettingsClient(store.id)
  );
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [generatedQrPreview, setGeneratedQrPreview] = useState<string>('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    dataRepository
      .getStorePaymentSettings(store.id)
      .then((settings) => {
        if (active) setForm(settings);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsub = subscribeStorePaymentSettingsInFirestore(store.id, (remote) => {
      if (!active) return;
      setForm((prev) => {
        const prevMs = Date.parse(prev.updatedAt || '') || 0;
        const remoteMs = Date.parse(remote.updatedAt || '') || 0;
        return remoteMs >= prevMs ? remote : prev;
      });
    });

    return () => {
      active = false;
      unsub();
    };
  }, [store.id]);

  useEffect(() => {
    let cancelled = false;
    if (!form.qrisPayload.trim()) {
      setGeneratedQrPreview('');
      return;
    }
    QRCode.toDataURL(form.qrisPayload.trim(), { width: 220, margin: 1 })
      .then((url) => {
        if (!cancelled) setGeneratedQrPreview(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrPreview('');
      });
    return () => {
      cancelled = true;
    };
  }, [form.qrisPayload]);

  const handleUploadQrisImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (dataUrl.length > 260_000) {
        setStatusMsg({ type: 'err', text: copy.errQrisImageTooBig });
        return;
      }
      setForm((prev) => ({ ...prev, qrisImageUrl: dataUrl }));
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || copy.errQrisImageTooBig });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (!form.cashEnabled && !form.bankTransferEnabled && !form.ewalletQrisEnabled) {
      setStatusMsg({ type: 'err', text: copy.errMinOne });
      return;
    }

    if (
      form.bankTransferEnabled &&
      (!form.bankName.trim() || !form.bankAccountNumber.trim() || !form.bankAccountHolder.trim())
    ) {
      setStatusMsg({ type: 'err', text: copy.errBankRequired });
      return;
    }

    if (
      form.ewalletQrisEnabled &&
      !form.ewalletAccountNumber.trim() &&
      !form.qrisPayload.trim() &&
      !form.qrisImageUrl.trim()
    ) {
      setStatusMsg({ type: 'err', text: copy.errQrisRequired });
      return;
    }

    setSaving(true);
    try {
      const saved = await dataRepository.saveStorePaymentSettings(
        store.id,
        ownerToken,
        form,
        store
      );
      setForm(saved);
      setStatusMsg({ type: 'ok', text: copy.savedOk });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || copy.saveErr });
    } finally {
      setSaving(false);
    }
  };

  const activeMethodsList = [
    form.cashEnabled ? 'Cash' : null,
    form.bankTransferEnabled ? 'Bank' : null,
    form.ewalletQrisEnabled ? 'QRIS / E-Wallet' : null,
  ].filter(Boolean) as string[];

  return (
    <OwnerAccordionCard
      isOpen={isOpen}
      onToggle={() => setIsOpen((v) => !v)}
      icon={<QrCode className="w-5 h-5" />}
      iconContainerClassName="bg-[#ECFDF5] border border-emerald-200 text-emerald-700"
      title={copy.title}
      badge={
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
          {loading ? 'Memuat...' : `${activeMethodsList.length} Metode Aktif`}
        </span>
      }
      summary={
        loading
          ? 'Memuat status metode pembayaran...'
          : activeMethodsList.length > 0
            ? `Aktif: ${activeMethodsList.join(' · ')}`
            : 'Belum ada metode aktif'
      }
    >
      <p className="text-xs sm:text-sm text-[#475569]">{copy.subtitle}</p>

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          <span>Memuat pengaturan pembayaran...</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {statusMsg && (
            <div
              role="status"
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {statusMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* 3 Toggle Metode Pembayaran */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Cash */}
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, cashEnabled: !prev.cashEnabled }))}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.cashEnabled
                  ? 'bg-[#ECFDF5] border-emerald-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  {copy.cashTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.cashEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.cashEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.cashDesc}</p>
            </button>

            {/* Transfer Bank */}
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, bankTransferEnabled: !prev.bankTransferEnabled }))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.bankTransferEnabled
                  ? 'bg-[#E0F2FE] border-sky-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <Building2 className="w-4 h-4 text-[#0284C7]" />
                  {copy.bankTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.bankTransferEnabled
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.bankTransferEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.bankDesc}</p>
            </button>

            {/* E-Wallet / QRIS */}
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, ewalletQrisEnabled: !prev.ewalletQrisEnabled }))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                form.ewalletQrisEnabled
                  ? 'bg-[#FEF9C3]/80 border-amber-300 shadow-sm'
                  : 'bg-slate-50 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1E293B]">
                  <QrCode className="w-4 h-4 text-amber-700" />
                  {copy.qrisTitle}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    form.ewalletQrisEnabled
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {form.ewalletQrisEnabled ? copy.activeText : copy.inactiveText}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{copy.qrisDesc}</p>
            </button>
          </div>

          {/* Detail Rekening Transfer Bank */}
          {form.bankTransferEnabled && (
            <div className="rounded-2xl border border-sky-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0369A1] uppercase tracking-wide">
                <Building2 className="w-4 h-4" />
                <span>{copy.bankTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankNameLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankName}
                    onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
                    placeholder={copy.bankNamePlaceholder}
                    maxLength={80}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankAccLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankAccountNumber: e.target.value }))
                    }
                    placeholder={copy.bankAccPlaceholder}
                    maxLength={64}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white font-mono text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.bankHolderLabel}
                  </label>
                  <input
                    type="text"
                    value={form.bankAccountHolder}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankAccountHolder: e.target.value }))
                    }
                    placeholder={copy.bankHolderPlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Detail E-Wallet & QRIS */}
          {form.ewalletQrisEnabled && (
            <div className="rounded-2xl border border-amber-200 bg-[#FFFDF5] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 uppercase tracking-wide">
                <QrCode className="w-4 h-4" />
                <span>{copy.qrisTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletProviderLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletProvider}
                    onChange={(e) => setForm((p) => ({ ...p, ewalletProvider: e.target.value }))}
                    placeholder={copy.ewalletProviderPlaceholder}
                    maxLength={80}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletAccLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletAccountNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ewalletAccountNumber: e.target.value }))
                    }
                    placeholder={copy.ewalletAccPlaceholder}
                    maxLength={64}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white font-mono text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ewalletNameLabel}
                  </label>
                  <input
                    type="text"
                    value={form.ewalletAccountName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ewalletAccountName: e.target.value }))
                    }
                    placeholder={copy.ewalletNamePlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.qrisMerchantLabel}
                  </label>
                  <input
                    type="text"
                    value={form.qrisMerchantName}
                    onChange={(e) => setForm((p) => ({ ...p, qrisMerchantName: e.target.value }))}
                    placeholder={copy.qrisMerchantPlaceholder}
                    maxLength={120}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-amber-200 bg-white text-sm text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.qrisPayloadLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={form.qrisPayload}
                    onChange={(e) => setForm((p) => ({ ...p, qrisPayload: e.target.value }))}
                    placeholder={copy.qrisPayloadPlaceholder}
                    maxLength={1024}
                    className="w-full px-3.5 py-2 rounded-2xl border border-amber-200 bg-white font-mono text-xs text-[#1E293B] focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#1E293B]">
                    {copy.qrisImageLabel}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[40px] px-4 py-2 rounded-full bg-white border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{copy.uploadQrisBtn}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadQrisImage}
                        className="sr-only"
                      />
                    </label>
                    {form.qrisImageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, qrisImageUrl: '' }))}
                        className="min-h-[40px] px-3.5 py-2 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{copy.removeQrisBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {(form.qrisImageUrl || generatedQrPreview) && (
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  {form.qrisImageUrl && (
                    <div className="p-2.5 rounded-2xl bg-white border border-amber-200 text-center">
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                        {copy.qrisPreviewTitle}
                      </p>
                      <img
                        src={form.qrisImageUrl}
                        alt="QRIS Toko"
                        className="w-36 h-36 object-contain rounded-xl mx-auto"
                      />
                    </div>
                  )}
                  {generatedQrPreview && !form.qrisImageUrl && (
                    <div className="p-2.5 rounded-2xl bg-white border border-amber-200 text-center">
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                        {copy.qrisPreviewTitle}
                      </p>
                      <img
                        src={generatedQrPreview}
                        alt="QRIS Generated"
                        className="w-36 h-36 object-contain rounded-xl mx-auto"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Catatan Pembayaran Konsumen */}
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              {copy.instructionsLabel}
            </label>
            <input
              type="text"
              value={form.paymentInstructions}
              onChange={(e) => setForm((p) => ({ ...p, paymentInstructions: e.target.value }))}
              placeholder={copy.instructionsPlaceholder}
              maxLength={400}
              className="w-full min-h-[42px] px-4 py-2 rounded-full border border-sky-200 bg-[#F8FAFC] text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm btn-pastel-spring"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? copy.savingBtn : copy.saveBtn}</span>
            </button>
          </div>
        </form>
      )}
    </OwnerAccordionCard>
  );
};
