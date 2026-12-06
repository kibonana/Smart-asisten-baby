import React, { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';

const PWA_LABELS = {
  id: {
    installShort: 'Install',
    deviceBtn: 'Install Perangkat',
    guideTitle: 'Pasang di Android & Windows',
    winTitle: 'Di Komputer Windows (Chrome / Edge):',
    winDesc:
      'Klik ikon Install / Pasang Aplikasi di ujung kanan bilah alamat browser, atau menu titik tiga → Install Smart Baby Assistant.',
    mobTitle: 'Di HP / Tablet / Android TV (Chrome):',
    mobDesc:
      'Ketuk menu titik tiga kanan atas → pilih Tambahkan ke Layar Utama / Install Aplikasi. Data toko tersimpan aman di perangkat ini.',
    okBtn: 'Mengerti',
  },
  zh: {
    installShort: '安装',
    deviceBtn: '安装到设备',
    guideTitle: '在 Android 与 Windows 上安装',
    winTitle: 'Windows 电脑（Chrome / Edge）：',
    winDesc: '点击地址栏右侧的“安装应用”图标，或在右上角菜单选择“安装 Smart Baby Assistant”。',
    mobTitle: '手机 / 平板 / Android TV（Chrome）：',
    mobDesc: '点击右上角三点菜单 → 选择“添加到主屏幕 / 安装应用”，数据将安全缓存在本地。',
    okBtn: '我知道了',
  },
  en: {
    installShort: 'Install',
    deviceBtn: 'Install Device',
    guideTitle: 'Install on Android & Windows',
    winTitle: 'On Windows PC (Chrome / Edge):',
    winDesc:
      'Click the Install icon at the right end of the address bar, or open the three-dot menu → Install Smart Baby Assistant.',
    mobTitle: 'On Phone / Tablet / Android TV (Chrome):',
    mobDesc:
      'Tap the top-right three-dot menu → Add to Home screen / Install app. Store data is saved safely on this device.',
    okBtn: 'Got It',
  },
  pt: {
    installShort: 'Instalar',
    deviceBtn: 'Instalar App',
    guideTitle: 'Instalar no Android e Windows',
    winTitle: 'No Computador Windows (Chrome / Edge):',
    winDesc:
      'Clique no ícone Instalar na barra de endereços ou abra o menu de três pontos → Instalar Smart Baby Assistant.',
    mobTitle: 'No Telemóvel / Tablet / Android TV (Chrome):',
    mobDesc:
      'Toque no menu de três pontos → Adicionar ao ecrã principal / Instalar aplicação.',
    okBtn: 'Entendi',
  },
  ms: {
    installShort: 'Pasang',
    deviceBtn: 'Pasang Peranti',
    guideTitle: 'Pasang di Android & Windows',
    winTitle: 'Di Komputer Windows (Chrome / Edge):',
    winDesc:
      'Klik ikon Pasang Aplikasi di hujung kanan bar alamat pelayar, atau menu tiga titik → Install Smart Baby Assistant.',
    mobTitle: 'Di Telefon / Tablet / Android TV (Chrome):',
    mobDesc:
      'Ketik menu tiga titik atas kanan → pilih Tambah ke Skrin Utama / Pasang Aplikasi.',
    okBtn: 'Faham',
  },
} as const;

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { language, t } = useI18n();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const ui = PWA_LABELS[language] || PWA_LABELS.id;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title={t('pwa.installBtn')}
        className="min-h-[38px] px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer btn-pastel-spring"
      >
        <Download className="w-3.5 h-3.5 text-[#0284C7]" />
        <span className="hidden sm:inline">{t('pwa.installBtn')}</span>
        <span className="sm:hidden">{ui.installShort}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        title={ui.guideTitle}
        className="min-h-[38px] px-3 py-1.5 rounded-full bg-sky-50/90 border border-sky-200 hover:bg-sky-100 text-[#1E293B] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer btn-pastel-spring"
      >
        <MonitorSmartphone className="w-3.5 h-3.5 text-[#0284C7]" />
        <span className="hidden lg:inline">{ui.deviceBtn}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-sky-200 shadow-[0_20px_50px_rgba(148,163,184,0.28)] space-y-4 text-[#1E293B] animate-pastel-enter">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                {isIOS ? t('pwa.iosGuideTitle') : ui.guideTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t('common.close')}
                className="w-9 h-9 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 flex items-center justify-center cursor-pointer text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-[#475569] space-y-2 leading-relaxed">
                <p>{t('pwa.iosGuideBody')}</p>
              </div>
            ) : (
              <div className="text-sm text-[#475569] space-y-3 leading-relaxed">
                <div>
                  <p className="font-bold text-[#1E293B]">{ui.winTitle}</p>
                  <p className="text-xs text-[#475569] mt-0.5">{ui.winDesc}</p>
                </div>
                <div>
                  <p className="font-bold text-[#1E293B]">{ui.mobTitle}</p>
                  <p className="text-xs text-[#475569] mt-0.5">{ui.mobDesc}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#1E293B] text-sm font-display font-extrabold cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
            >
              {ui.okBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
