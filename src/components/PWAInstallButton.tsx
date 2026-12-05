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
        className="min-h-[38px] px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer btn-pastel-spring"
      >
        <Download className="w-3.5 h-3.5 text-[#0284C7]" />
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
        className="min-h-[38px] px-3 py-1.5 rounded-full bg-sky-50/90 border border-sky-200 hover:bg-sky-100 text-[#1E293B] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer btn-pastel-spring"
      >
        <MonitorSmartphone className="w-3.5 h-3.5 text-[#0284C7]" />
        <span className="hidden lg:inline">Install Perangkat</span>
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
                Pasang di Android &amp; Windows
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-9 h-9 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 flex items-center justify-center cursor-pointer text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-[#475569] space-y-2 leading-relaxed">
                <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> pada Safari.</p>
                <p>2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</p>
              </div>
            ) : (
              <div className="text-sm text-[#475569] space-y-3 leading-relaxed">
                <div>
                  <p className="font-bold text-[#1E293B]">Di Komputer Windows (Chrome / Edge):</p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Klik ikon <strong>Install / Pasang Aplikasi</strong> di ujung kanan bilah alamat
                    browser, atau menu titik tiga → <em>Install Smart Baby Assistant</em>. Aplikasi
                    akan muncul sebagai program Windows terpisah.
                  </p>
                </div>
                <div>
                  <p className="font-bold text-[#1E293B]">Di HP / Tablet / Android TV (Chrome):</p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Ketuk menu titik tiga kanan atas → pilih <strong>Tambahkan ke Layar Utama /
                    Install Aplikasi</strong>. Semua data toko tersimpan langsung di perangkat ini.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#1E293B] text-sm font-display font-extrabold cursor-pointer shadow-[0_8px_20px_rgba(56,189,248,0.22)] btn-pastel-spring"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
