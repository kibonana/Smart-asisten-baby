import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MapPin,
  Plus,
  ShieldAlert,
  Store,
  UserCheck,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildAdPlanOptions,
  buildSubscriptionPlanOptions,
  DEFAULT_PRICING_CONFIG,
  formatRupiah,
  getPlanMonths,
} from '../constants/categories';
import { isFirebaseConfigured } from '../services/firebase';
import {
  createStoreRequestInFirestore,
  fetchPricingConfigFromFirestore,
  fetchSalesAccountWithVerifierFromFirestore,
  listSalesStoreRequestsFromFirestore,
  subscribePricingConfigInFirestore,
  subscribeSalesAccountByIdInFirestore,
  subscribeSalesStoreRequestsInFirestore,
} from '../services/firestoreSync';
import {
  loadCachedPricingConfig,
  loadCachedSalesRequests,
  saveCachedPricingConfig,
  saveCachedSalesRequests,
} from '../storage/salesDeviceDb';
import type {
  PricingConfigRecord,
  SalesAccountRecord,
  StoreRegistrationRequestRecord,
  StoreRequestStatus,
} from '../types';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import {
  StoreRegistrationForm,
  type UnifiedStoreRegistrationPayload,
} from './StoreRegistrationForm';

interface SalesPortalViewProps {
  salesAccount: SalesAccountRecord;
  isOnline: boolean;
  onLogoutSales: () => void;
}

type SalesRequestFilter = 'all' | StoreRequestStatus;

const SALES_COPY: Record<
  AppLanguage,
  {
    fbNotReady: string;
    internetReq: string;
    salesDeactivated: string;
    submitSuccess: (storeName: string) => string;
    statusApproved: string;
    statusRejected: string;
    statusPending: string;
    portalBadge: string;
    greeting: (name: string) => string;
    regionLabel: string;
    activeStatus: string;
    inactiveStatus: string;
    closeFormBtn: string;
    newRegBtn: string;
    logoutBtn: string;
    statPending: string;
    statApproved: string;
    statRejected: string;
    deactivatedAlert: string;
    offlineAlert: string;
    closeNoticeAria: string;
    historyTitle: string;
    historySubtitle: string;
    filterAll: (n: number) => string;
    filterPending: (n: number) => string;
    filterApproved: (n: number) => string;
    filterRejected: (n: number) => string;
    emptyList: string;
    createNewBtn: string;
    storeIdPrefix: string;
    submittedAt: string;
    processedAt: string;
    totalPkgCost: string;
    colStaffId: string;
    colOwnerId: string;
    colStorePkg: string;
    colAdPkg: string;
    adStoreFmt: (dur: string, price: string) => string;
    adDev: string;
    adNone: string;
    extraDiscount: string;
    paymentNote: string;
    viewProofBtn: string;
    rejectionReason: string;
    proofModalTitle: string;
    closePreviewAria: string;
    proofImgAlt: string;
  }
> = {
  id: {
    fbNotReady: 'Firebase Firestore belum terkonfigurasi.',
    internetReq: 'Koneksi internet diperlukan untuk mengirim pengajuan ke antrean Pengembang.',
    salesDeactivated:
      'Akun Sales Anda sedang dinonaktifkan oleh Pengembang sehingga tidak dapat mengirim pengajuan baru.',
    submitSuccess: (storeName) =>
      `Pengajuan pendaftaran toko "${storeName}" berhasil masuk ke antrean Pengembang dengan status Menunggu Persetujuan.`,
    statusApproved: 'Aktif / Disetujui',
    statusRejected: 'Ditolak',
    statusPending: 'Menunggu Persetujuan',
    portalBadge: 'Portal Sales Lapangan · Smart Baby Assistant',
    greeting: (name) => `Halo, ${name}`,
    regionLabel: 'Wilayah:',
    activeStatus: 'Akun Sales Aktif',
    inactiveStatus: 'Akun Sales Dinonaktifkan',
    closeFormBtn: 'Tutup Form Pengajuan',
    newRegBtn: 'Ajukan Pendaftaran Toko',
    logoutBtn: 'Keluar Sales',
    statPending: 'Menunggu',
    statApproved: 'Aktif / Disetujui',
    statRejected: 'Ditolak',
    deactivatedAlert:
      'Akun Sales Anda sedang dinonaktifkan oleh Pengembang. Anda hanya dapat melihat riwayat pengajuan sebelumnya hingga diaktifkan kembali.',
    offlineAlert:
      'Perangkat sedang offline. Sambungkan ke internet untuk mengirim pengajuan pendaftaran toko baru atau menerima pembaruan persetujuan Pengembang secara real-time.',
    closeNoticeAria: 'Tutup pemberitahuan',
    historyTitle: 'Riwayat Pengajuan Pendaftaran Toko Anda',
    historySubtitle:
      'Status diperbarui otomatis saat Pengembang menyetujui (Accept) atau menolak pengajuan. Sales tidak dapat mengaktifkan toko sendiri maupun mengakses data internal toko lain.',
    filterAll: (n) => `Semua (${n})`,
    filterPending: (n) => `Menunggu (${n})`,
    filterApproved: (n) => `Aktif (${n})`,
    filterRejected: (n) => `Ditolak (${n})`,
    emptyList: 'Belum ada pengajuan pendaftaran toko pada filter ini.',
    createNewBtn: 'Buat Pengajuan Toko Baru',
    storeIdPrefix: 'Store ID',
    submittedAt: 'Diajukan:',
    processedAt: 'Diproses:',
    totalPkgCost: 'Total Biaya Paket',
    colStaffId: 'User ID Pegawai Toko',
    colOwnerId: 'User ID Menu Owner',
    colStorePkg: 'Paket Toko Terdaftar',
    colAdPkg: 'Paket Iklan Berbayar',
    adStoreFmt: (dur, price) => `Iklan Toko (${dur}) · ${price}`,
    adDev: 'Iklan Pengembang',
    adNone: 'Tanpa Paket Iklan',
    extraDiscount: 'Tambahan Diskon:',
    paymentNote: 'Catatan Pembayaran:',
    viewProofBtn: 'Lihat Bukti Pembayaran',
    rejectionReason: 'Alasan Penolakan:',
    proofModalTitle: 'Bukti Pembayaran Pengajuan',
    closePreviewAria: 'Tutup pratinjau',
    proofImgAlt: 'Bukti pembayaran',
  },
  zh: {
    fbNotReady: 'Firebase Firestore 尚未配置。',
    internetReq: '需要网络连接才能将注册申请提交至开发者审批队列。',
    salesDeactivated: '您的销售账号已被开发者停用，暂时无法提交新申请。',
    submitSuccess: (storeName) =>
      `门店「${storeName}」的注册申请已成功进入开发者审批队列（待审批）。`,
    statusApproved: '已激活 / 已批准',
    statusRejected: '已拒绝',
    statusPending: '等待审批',
    portalBadge: '外勤销售门户 · Smart Baby Assistant',
    greeting: (name) => `你好，${name}`,
    regionLabel: '负责区域：',
    activeStatus: '销售账号已激活',
    inactiveStatus: '销售账号已停用',
    closeFormBtn: '收起申请表',
    newRegBtn: '申请注册门店',
    logoutBtn: '退出销售端',
    statPending: '待审批',
    statApproved: '已激活 / 通过',
    statRejected: '已拒绝',
    deactivatedAlert: '您的销售账号已被开发者停用。在重新激活前，您只能查看历史提交记录。',
    offlineAlert: '当前设备处于离线状态。请联网以提交新门店申请或实时接收开发者审批更新。',
    closeNoticeAria: '关闭通知',
    historyTitle: '您的门店注册申请记录',
    historySubtitle:
      '开发者批准（Accept）或拒绝后状态会自动更新。销售无法自行激活门店，也不能访问其他门店的内部数据。',
    filterAll: (n) => `全部 (${n})`,
    filterPending: (n) => `待审批 (${n})`,
    filterApproved: (n) => `已激活 (${n})`,
    filterRejected: (n) => `已拒绝 (${n})`,
    emptyList: '此筛选条件下暂无门店注册申请。',
    createNewBtn: '创建新门店申请',
    storeIdPrefix: '门店 ID',
    submittedAt: '提交时间：',
    processedAt: '处理时间：',
    totalPkgCost: '套餐总费用',
    colStaffId: '店员账号 User ID',
    colOwnerId: '店主菜单 User ID',
    colStorePkg: '注册门店套餐',
    colAdPkg: '付费广告套餐',
    adStoreFmt: (dur, price) => `门店广告 (${dur}) · ${price}`,
    adDev: '开发者广告',
    adNone: '无广告套餐',
    extraDiscount: '额外折扣：',
    paymentNote: '付款备注：',
    viewProofBtn: '查看付款凭证',
    rejectionReason: '拒绝原因：',
    proofModalTitle: '申请付款凭证',
    closePreviewAria: '关闭预览',
    proofImgAlt: '付款凭证',
  },
  en: {
    fbNotReady: 'Firebase Firestore is not configured yet.',
    internetReq: 'Internet connection is required to send submissions to the Developer queue.',
    salesDeactivated:
      'Your Sales account has been deactivated by the Developer, so you cannot submit new requests.',
    submitSuccess: (storeName) =>
      `Store registration request for "${storeName}" has been submitted to the Developer queue (Pending Approval).`,
    statusApproved: 'Active / Approved',
    statusRejected: 'Rejected',
    statusPending: 'Pending Approval',
    portalBadge: 'Field Sales Portal · Smart Baby Assistant',
    greeting: (name) => `Hello, ${name}`,
    regionLabel: 'Region:',
    activeStatus: 'Sales Account Active',
    inactiveStatus: 'Sales Account Deactivated',
    closeFormBtn: 'Close Request Form',
    newRegBtn: 'Submit Store Registration',
    logoutBtn: 'Sign Out Sales',
    statPending: 'Pending',
    statApproved: 'Active / Approved',
    statRejected: 'Rejected',
    deactivatedAlert:
      'Your Sales account has been deactivated by the Developer. You can only view previous submissions until reactivated.',
    offlineAlert:
      'Device is currently offline. Connect to the internet to submit new store registrations or receive real-time Developer approvals.',
    closeNoticeAria: 'Close notification',
    historyTitle: 'Your Store Registration History',
    historySubtitle:
      'Status updates automatically when the Developer approves (Accept) or rejects a request. Sales cannot self-activate stores or access other stores internal data.',
    filterAll: (n) => `All (${n})`,
    filterPending: (n) => `Pending (${n})`,
    filterApproved: (n) => `Active (${n})`,
    filterRejected: (n) => `Rejected (${n})`,
    emptyList: 'No store registration requests in this filter yet.',
    createNewBtn: 'Create New Store Request',
    storeIdPrefix: 'Store ID',
    submittedAt: 'Submitted:',
    processedAt: 'Processed:',
    totalPkgCost: 'Total Plan Cost',
    colStaffId: 'Store Staff User ID',
    colOwnerId: 'Owner Menu User ID',
    colStorePkg: 'Registered Store Plan',
    colAdPkg: 'Paid Ad Plan',
    adStoreFmt: (dur, price) => `Store Ads (${dur}) · ${price}`,
    adDev: 'Developer Ads',
    adNone: 'No Ad Plan',
    extraDiscount: 'Extra Discount:',
    paymentNote: 'Payment Note:',
    viewProofBtn: 'View Payment Proof',
    rejectionReason: 'Rejection Reason:',
    proofModalTitle: 'Submission Payment Proof',
    closePreviewAria: 'Close preview',
    proofImgAlt: 'Payment proof',
  },
  pt: {
    fbNotReady: 'O Firebase Firestore ainda não está configurado.',
    internetReq: 'É necessária ligação à internet para enviar pedidos para a fila do Programador.',
    salesDeactivated:
      'A sua conta Comercial foi desativada pelo Programador e não pode enviar novos pedidos.',
    submitSuccess: (storeName) =>
      `O pedido de registo da loja "${storeName}" entrou na fila do Programador com estado A aguardar aprovação.`,
    statusApproved: 'Ativo / Aprovado',
    statusRejected: 'Rejeitado',
    statusPending: 'A aguardar aprovação',
    portalBadge: 'Portal Comercial de Terreno · Smart Baby Assistant',
    greeting: (name) => `Olá, ${name}`,
    regionLabel: 'Região:',
    activeStatus: 'Conta Comercial Ativa',
    inactiveStatus: 'Conta Comercial Desativada',
    closeFormBtn: 'Fechar Formulário',
    newRegBtn: 'Pedir Registo de Loja',
    logoutBtn: 'Sair Comercial',
    statPending: 'Pendentes',
    statApproved: 'Ativos / Aprovados',
    statRejected: 'Rejeitados',
    deactivatedAlert:
      'A sua conta Comercial foi desativada pelo Programador. Só pode consultar o histórico anterior até ser reativada.',
    offlineAlert:
      'O dispositivo está offline. Ligue-se à internet para enviar novos pedidos de loja ou receber aprovações em tempo real.',
    closeNoticeAria: 'Fechar notificação',
    historyTitle: 'Histórico de Pedidos de Registo de Lojas',
    historySubtitle:
      'O estado é atualizado automaticamente quando o Programador aprova (Accept) ou rejeita o pedido. A equipa comercial não pode ativar lojas nem aceder a dados de outras lojas.',
    filterAll: (n) => `Todos (${n})`,
    filterPending: (n) => `Pendentes (${n})`,
    filterApproved: (n) => `Ativos (${n})`,
    filterRejected: (n) => `Rejeitados (${n})`,
    emptyList: 'Ainda não há pedidos de registo de loja neste filtro.',
    createNewBtn: 'Criar Novo Pedido de Loja',
    storeIdPrefix: 'Store ID',
    submittedAt: 'Submetido:',
    processedAt: 'Processado:',
    totalPkgCost: 'Custo Total do Pacote',
    colStaffId: 'User ID Funcionário',
    colOwnerId: 'User ID Menu Proprietário',
    colStorePkg: 'Plano da Loja Registada',
    colAdPkg: 'Plano de Anúncios Pagos',
    adStoreFmt: (dur, price) => `Anúncios Loja (${dur}) · ${price}`,
    adDev: 'Anúncios Programador',
    adNone: 'Sem Plano de Anúncios',
    extraDiscount: 'Desconto Adicional:',
    paymentNote: 'Nota de Pagamento:',
    viewProofBtn: 'Ver Comprovativo',
    rejectionReason: 'Motivo da Rejeição:',
    proofModalTitle: 'Comprovativo de Pagamento do Pedido',
    closePreviewAria: 'Fechar pré-visualização',
    proofImgAlt: 'Comprovativo de pagamento',
  },
  ms: {
    fbNotReady: 'Firebase Firestore belum dikonfigurasi.',
    internetReq: 'Sambungan internet diperlukan untuk menghantar permohonan ke giliran Pembangun.',
    salesDeactivated:
      'Akaun Sales anda sedang dinyahaktifkan oleh Pembangun jadi tidak dapat menghantar permohonan baharu.',
    submitSuccess: (storeName) =>
      `Permohonan pendaftaran kedai "${storeName}" berjaya masuk ke giliran Pembangun dengan status Menunggu Kelulusan.`,
    statusApproved: 'Aktif / Diluluskan',
    statusRejected: 'Ditolak',
    statusPending: 'Menunggu Kelulusan',
    portalBadge: 'Portal Sales Lapangan · Smart Baby Assistant',
    greeting: (name) => `Halo, ${name}`,
    regionLabel: 'Wilayah:',
    activeStatus: 'Akaun Sales Aktif',
    inactiveStatus: 'Akaun Sales Dinyahaktifkan',
    closeFormBtn: 'Tutup Borang Permohonan',
    newRegBtn: 'Mohon Pendaftaran Kedai',
    logoutBtn: 'Keluar Sales',
    statPending: 'Menunggu',
    statApproved: 'Aktif / Diluluskan',
    statRejected: 'Ditolak',
    deactivatedAlert:
      'Akaun Sales anda sedang dinyahaktifkan oleh Pembangun. Anda hanya dapat melihat sejarah permohonan terdahulu sehingga diaktifkan semula.',
    offlineAlert:
      'Peranti sedang offline. Sambungkan ke internet untuk menghantar permohonan kedai baharu atau menerima kemas kini kelulusan Pembangun secara masa nyata.',
    closeNoticeAria: 'Tutup pemberitahuan',
    historyTitle: 'Sejarah Permohonan Pendaftaran Kedai Anda',
    historySubtitle:
      'Status dikemas kini automatik apabila Pembangun meluluskan (Accept) atau menolak permohonan. Sales tidak boleh mengaktifkan kedai sendiri atau mengakses data dalaman kedai lain.',
    filterAll: (n) => `Semua (${n})`,
    filterPending: (n) => `Menunggu (${n})`,
    filterApproved: (n) => `Aktif (${n})`,
    filterRejected: (n) => `Ditolak (${n})`,
    emptyList: 'Belum ada permohonan pendaftaran kedai pada penapis ini.',
    createNewBtn: 'Buat Permohonan Kedai Baharu',
    storeIdPrefix: 'Store ID',
    submittedAt: 'Dimohon:',
    processedAt: 'Diproses:',
    totalPkgCost: 'Jumlah Kos Pakej',
    colStaffId: 'ID Pengguna Staf Kedai',
    colOwnerId: 'ID Pengguna Menu Pemilik',
    colStorePkg: 'Pakej Kedai Berdaftar',
    colAdPkg: 'Pakej Iklan Berbayar',
    adStoreFmt: (dur, price) => `Iklan Kedai (${dur}) · ${price}`,
    adDev: 'Iklan Pembangun',
    adNone: 'Tanpa Pakej Iklan',
    extraDiscount: 'Diskaun Tambahan:',
    paymentNote: 'Catatan Pembayaran:',
    viewProofBtn: 'Lihat Bukti Pembayaran',
    rejectionReason: 'Sebab Penolakan:',
    proofModalTitle: 'Bukti Pembayaran Permohonan',
    closePreviewAria: 'Tutup pratonton',
    proofImgAlt: 'Bukti pembayaran',
  },
};

export const SalesPortalView: React.FC<SalesPortalViewProps> = ({
  salesAccount,
  isOnline,
  onLogoutSales,
}) => {
  const { language, tr, getAdDurationLabel, formatDateTimeLocalized } = useI18n();
  const copy = SALES_COPY[language] || SALES_COPY.id;
  const [liveAccount, setLiveAccount] = useState<SalesAccountRecord>(salesAccount);
  const [pricingConfig, setPricingConfig] = useState<PricingConfigRecord>(() =>
    loadCachedPricingConfig()
  );
  const [requests, setRequests] = useState<StoreRegistrationRequestRecord[]>(() =>
    loadCachedSalesRequests(salesAccount.userId)
  );
  const [showForm, setShowForm] = useState<boolean>(
    () => loadCachedSalesRequests(salesAccount.userId).length === 0
  );
  const [statusFilter, setStatusFilter] = useState<SalesRequestFilter>('all');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');

  useEffect(() => {
    setLiveAccount(salesAccount);
    const cached = loadCachedSalesRequests(salesAccount.userId);
    setRequests(cached);
    setShowForm(cached.length === 0);
  }, [salesAccount]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    let cancelled = false;
    void fetchPricingConfigFromFirestore().then((cfg) => {
      if (!cancelled && cfg) {
        setPricingConfig(cfg);
        saveCachedPricingConfig(cfg);
      }
    });

    const unsubPricing = subscribePricingConfigInFirestore((cfg) => {
      if (!cancelled) {
        setPricingConfig(cfg);
        saveCachedPricingConfig(cfg);
      }
    });

    void listSalesStoreRequestsFromFirestore(salesAccount.userId).then((list) => {
      if (!cancelled && list.length > 0) {
        setRequests(list);
        saveCachedSalesRequests(salesAccount.userId, list);
      }
    });

    const unsubRequests = subscribeSalesStoreRequestsInFirestore(salesAccount.userId, (list) => {
      if (!cancelled) {
        setRequests(list);
        saveCachedSalesRequests(salesAccount.userId, list);
      }
    });

    void fetchSalesAccountWithVerifierFromFirestore(salesAccount.userId).then((res) => {
      if (!cancelled && res?.account) {
        setLiveAccount(res.account);
      }
    });

    const unsubAccount = subscribeSalesAccountByIdInFirestore(salesAccount.userId, (acc) => {
      if (!cancelled && acc) {
        setLiveAccount(acc);
      }
    });

    return () => {
      cancelled = true;
      unsubPricing();
      unsubRequests();
      unsubAccount();
    };
  }, [salesAccount.userId]);

  const counts = useMemo(() => {
    return {
      all: requests.length,
      pending: requests.filter((r) => r.status === 'pending').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleSubmitRegistration = async (payload: UnifiedStoreRegistrationPayload) => {
    if (submitting) return;
    setErrorMsg('');
    setNotice('');

    if (!isFirebaseConfigured) {
      throw new Error(copy.fbNotReady);
    }
    if (!isOnline) {
      throw new Error(copy.internetReq);
    }

    setSubmitting(true);
    try {
      const latestSales = await fetchSalesAccountWithVerifierFromFirestore(salesAccount.userId);
      if (latestSales && !latestSales.account.isActive) {
        setLiveAccount(latestSales.account);
        throw new Error(copy.salesDeactivated);
      }

      const created = await createStoreRequestInFirestore({
        sales: latestSales?.account || liveAccount,
        ...payload,
      });
      setRequests((prev) => {
        const next = [created, ...prev.filter((r) => r.id !== created.id)];
        saveCachedSalesRequests(salesAccount.userId, next);
        return next;
      });
      setShowForm(false);
      setNotice(copy.submitSuccess(created.storeName));
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (req: StoreRegistrationRequestRecord) => {
    if (req.status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.statusApproved}</span>
        </span>
      );
    }
    if (req.status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-700 text-xs font-extrabold">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.statusRejected}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{copy.statusPending}</span>
      </span>
    );
  };

  return (
    <main className="w-full max-w-6xl 2xl:max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 pt-6 sm:pt-9 pb-20 sm:pb-24 space-y-6 animate-pastel-enter">
      {/* Header Sales Portal */}
      <header className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border border-sky-200 p-5 sm:p-7 text-[#1E293B] shadow-[0_14px_36px_rgba(148,163,184,0.18)] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-sky-200 text-xs font-bold text-[#0369A1]">
              <UserCheck className="w-3.5 h-3.5" />
              <span>{copy.portalBadge}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E293B]">
              {copy.greeting(liveAccount.name)}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#475569]">
              <span className="font-mono font-bold text-[#0369A1]">@{liveAccount.userId}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                {copy.regionLabel} <strong className="text-[#1E293B]">{liveAccount.region}</strong>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  liveAccount.isActive
                    ? 'bg-[#ECFDF5] text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {liveAccount.isActive ? copy.activeStatus : copy.inactiveStatus}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {liveAccount.isActive && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setShowForm((prev) => !prev);
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-[1.03] border border-[#FCD34D] text-[#1E293B] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_6px_16px_rgba(253,230,138,0.45)] btn-pastel-spring"
              >
                <Plus className="w-4 h-4" />
                <span>{showForm ? copy.closeFormBtn : copy.newRegBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogoutSales}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-white/90 hover:bg-rose-50 border border-sky-200 hover:border-rose-200 text-[#1E293B] hover:text-rose-700 text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors btn-pastel-spring"
            >
              <LogOut className="w-4 h-4" />
              <span>{copy.logoutBtn}</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Status Pengajuan */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
          <div className="rounded-2xl bg-[#FFFBEB]/95 border border-[#FDE68A] px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-[#92400E] leading-tight">{copy.statPending}</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-[#B45309] tabular-nums">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5]/95 border border-emerald-200 px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-emerald-800 leading-tight">{copy.statApproved}</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-emerald-700 tabular-nums">
              {counts.approved}
            </p>
          </div>
          <div className="rounded-2xl bg-rose-50/95 border border-rose-200 px-2.5 sm:px-4 py-2.5 sm:py-3">
            <p className="text-[10px] sm:text-xs font-semibold text-rose-800 leading-tight">{copy.statRejected}</p>
            <p className="font-mono text-lg sm:text-2xl font-black text-rose-700 tabular-nums">
              {counts.rejected}
            </p>
          </div>
        </div>
      </header>

      {!liveAccount.isActive && (
        <div
          role="alert"
          className="p-4 rounded-3xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-start gap-2.5"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <span>
            {copy.deactivatedAlert}
          </span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="p-4 rounded-3xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm font-semibold flex items-start gap-2.5"
        >
          <WifiOff className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <span>
            {copy.offlineAlert}
          </span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-4 rounded-3xl bg-[#ECFDF5] border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <BadgeCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
            <span>{tr(notice)}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            aria-label={copy.closeNoticeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-3xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold"
        >
          {tr(errorMsg)}
        </div>
      )}

      {/* Form Pendaftaran Toko Terpadu (Sama persis dengan Menu Pengembang) */}
      {showForm && liveAccount.isActive && (
        <StoreRegistrationForm
          mode="sales"
          pricingConfig={pricingConfig || DEFAULT_PRICING_CONFIG}
          submitting={submitting}
          onCancel={requests.length > 0 ? () => setShowForm(false) : undefined}
          onSubmit={handleSubmitRegistration}
        />
      )}

      {/* Daftar Pengajuan Toko Milik Sales Ini */}
      <section className="rounded-3xl bg-white/95 border border-sky-200 p-5 sm:p-7 shadow-[0_14px_36px_rgba(148,163,184,0.16)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sky-100 pb-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] flex items-center gap-2">
              <Store className="w-5 h-5 text-[#0284C7]" />
              {copy.historyTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              {copy.historySubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: copy.filterAll(counts.all) },
                { id: 'pending', label: copy.filterPending(counts.pending) },
                { id: 'approved', label: copy.filterApproved(counts.approved) },
                { id: 'rejected', label: copy.filterRejected(counts.rejected) },
              ] as Array<{ id: SalesRequestFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer btn-pastel-spring ${
                  statusFilter === tab.id
                    ? 'bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#475569] hover:bg-[#E0F2FE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="rounded-3xl bg-[#F0F9FF] border border-dashed border-sky-200 p-8 text-center space-y-2">
            <p className="font-display font-bold text-[#1E293B]">
              {copy.emptyList}
            </p>
            {liveAccount.isActive && !showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-2 min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 btn-pastel-spring"
              >
                <Plus className="w-3.5 h-3.5" />
                {copy.createNewBtn}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredRequests.map((req) => (
              <article
                key={req.id}
                className="rounded-3xl border border-sky-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                        {req.storeName}
                      </h3>
                      {renderStatusBadge(req)}
                      {req.status === 'approved' && req.approvedStoreId && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] font-mono text-xs font-extrabold">
                          {copy.storeIdPrefix} #{req.approvedStoreId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#475569]">
                      {copy.submittedAt} {formatDateTimeLocalized(req.createdAt)}
                      {req.reviewedAt && (
                        <>
                          {' '}
                          · {copy.processedAt} {formatDateTimeLocalized(req.reviewedAt)}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] font-bold text-[#475569]">{copy.totalPkgCost}</p>
                    <p className="font-mono text-lg font-black text-[#0369A1] tabular-nums">
                      {formatRupiah(req.finalTotalPrice)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-white rounded-2xl border border-sky-100 p-3.5">
                  <div>
                    <p className="text-[#475569] font-semibold">{copy.colStaffId}</p>
                    <p className="font-mono font-bold text-[#1E293B] mt-0.5">{req.staffUserId}</p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">{copy.colOwnerId}</p>
                    <p className="font-mono font-bold text-[#1E293B] mt-0.5">{req.ownerUserId}</p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">{copy.colStorePkg}</p>
                    <p className="font-bold text-[#1E293B] mt-0.5">
                      {(() => {
                        const matchedSub = buildSubscriptionPlanOptions(pricingConfig).find(
                          (p) => p.id === req.subscriptionPlan
                        );
                        return matchedSub?.hasCustomName
                          ? matchedSub.label
                          : getAdDurationLabel(getPlanMonths(req.subscriptionPlan));
                      })()}{' '}
                      · {formatRupiah(req.subscriptionPrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#475569] font-semibold">{copy.colAdPkg}</p>
                    <p className="font-bold text-[#1E293B] mt-0.5">
                      {req.adMode === 'store' && req.adPlan
                        ? (() => {
                            const matchedAd = buildAdPlanOptions(pricingConfig).find(
                              (p) => p.id === req.adPlan
                            );
                            if (matchedAd?.hasCustomName) {
                              return `${matchedAd.label} · ${formatRupiah(req.adPrice)}`;
                            }
                            return copy.adStoreFmt(
                              getAdDurationLabel(getPlanMonths(req.adPlan)),
                              formatRupiah(req.adPrice)
                            );
                          })()
                        : req.adMode === 'developer'
                          ? copy.adDev
                          : copy.adNone}
                    </p>
                  </div>
                </div>

                {(req.discountType !== 'none' && req.discountValue > 0) ||
                req.paymentNote ||
                req.paymentProofUrl ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] pt-1">
                    <div className="space-y-1">
                      {req.discountType !== 'none' && req.discountValue > 0 && (
                        <p className="font-semibold text-emerald-700">
                          {copy.extraDiscount}{' '}
                          {req.discountType === 'percent'
                            ? `${req.discountValue}%`
                            : formatRupiah(req.discountValue)}
                        </p>
                      )}
                      {req.paymentNote && (
                        <p>
                          <strong>{copy.paymentNote}</strong> {req.paymentNote}
                        </p>
                      )}
                    </div>

                    {req.paymentProofUrl && (
                      <button
                        type="button"
                        onClick={() => setProofPreviewUrl(req.paymentProofUrl)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white border border-sky-200 hover:bg-[#E0F2FE] text-[#0369A1] font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {copy.viewProofBtn}
                      </button>
                    )}
                  </div>
                ) : null}

                {req.status === 'rejected' && req.rejectionReason && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                    <strong>{copy.rejectionReason}</strong> {req.rejectionReason}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Preview Bukti Pembayaran */}
      {proofPreviewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-5 space-y-3 border border-sky-200 shadow-[0_24px_54px_rgba(148,163,184,0.3)] animate-pastel-enter">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#1E293B]">
                {copy.proofModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setProofPreviewUrl('')}
                className="w-9 h-9 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer btn-pastel-spring"
                aria-label={copy.closePreviewAria}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={proofPreviewUrl}
              alt={copy.proofImgAlt}
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-50"
            />
          </div>
        </div>
      )}
    </main>
  );
};
