import React, { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Install aplikasi ini ke perangkat Android, Tablet, TV, atau Komputer Windows"
        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0F4C81] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install Aplikasi</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        title="Panduan Install Aplikasi di Android, Tablet, TV & Komputer Windows"
        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <MonitorSmartphone className="w-3.5 h-3.5 text-[#1D63DC]" />
        <span className="hidden lg:inline">Install Perangkat</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Pasang di Android &amp; Windows
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-slate-700 space-y-2 leading-relaxed">
                <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> pada Safari.</p>
                <p>2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</p>
              </div>
            ) : (
              <div className="text-sm text-slate-700 space-y-3 leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-900">Di Komputer Windows (Chrome / Edge):</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Klik ikon <strong>Install / Pasang Aplikasi</strong> di ujung kanan bilah alamat
                    browser, atau menu titik tiga → <em>Install Smart Baby Assistant</em>. Aplikasi
                    akan muncul sebagai program Windows terpisah.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Di HP / Tablet / Android TV (Chrome):</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Ketuk menu titik tiga kanan atas → pilih <strong>Tambahkan ke Layar Utama /
                    Install Aplikasi</strong>. Semua data toko tersimpan langsung di perangkat ini.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#1D63DC] text-white text-sm font-semibold cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
