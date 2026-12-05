import React from 'react';
import { ArrowRight, Download, ShieldAlert, Sparkles } from 'lucide-react';
import type { AppVersionInfoDoc } from '../services/firestoreSync';
import { isSafeApkDownloadUrl } from '../services/firestoreSync';
import { LoginBabyFaceIcon } from './MockupIcons';

interface AppUpdateModalProps {
  open: boolean;
  versionInfo: AppVersionInfoDoc;
  currentVersion: string;
  currentVersionCode: number;
  onDismissLater: () => void;
}

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({
  open,
  versionInfo,
  currentVersion,
  currentVersionCode,
  onDismissLater,
}) => {
  if (!open) return null;

  const safeDownloadUrl = isSafeApkDownloadUrl(versionInfo.apk_download_url)
    ? versionInfo.apk_download_url.trim()
    : '';
  const releaseNotesText =
    versionInfo.release_notes.trim() ||
    'Peningkatan performa, stabilitas sinkronisasi multi-perangkat, dan perbaikan bug.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-modal-title"
    >
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-3xl border border-sky-200 shadow-[0_24px_54px_rgba(148,163,184,0.32)] animate-pastel-enter">
        {/* Decorative Top Header */}
        <div className="relative bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] px-5 sm:px-6 pt-6 pb-6 text-[#1E293B] text-center border-b border-sky-200">
          <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-white/90 border border-sky-200 flex items-center justify-center shadow-sm animate-mascot-nod">
            <LoginBabyFaceIcon className="w-12 h-12 drop-shadow-xs" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold tracking-wide uppercase mb-2 shadow-xs">
            {versionInfo.force_update ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Update Wajib</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Versi Baru Tersedia</span>
              </>
            )}
          </div>

          <h2
            id="app-update-modal-title"
            className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] leading-snug"
          >
            {versionInfo.force_update
              ? 'Pembaruan Aplikasi Wajib'
              : 'Update Aplikasi Tersedia'}
          </h2>
          <p className="text-xs text-[#475569] mt-1 font-medium">
            Smart Baby Assistant · Paket APK Terbaru
          </p>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Version Comparison Strip */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#F0F9FF] border border-sky-200">
            <div className="text-left min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                Versi Perangkat
              </span>
              <span className="block text-sm font-extrabold text-[#1E293B] tabular-nums">
                v{currentVersion}{' '}
                <span className="text-[11px] font-semibold text-[#475569]">
                  (#{currentVersionCode})
                </span>
              </span>
            </div>

            <div className="w-8 h-8 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
              <ArrowRight className="w-4 h-4" />
            </div>

            <div className="text-right min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#0369A1]">
                Versi Terbaru
              </span>
              <span className="block text-sm font-extrabold text-[#0369A1] tabular-nums">
                v{versionInfo.latest_version}{' '}
                <span className="text-[11px] font-semibold text-sky-700">
                  (#{versionInfo.version_code})
                </span>
              </span>
            </div>
          </div>

          {/* Release Notes */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200/80 p-4 space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E293B]">
              Catatan Pembaruan
            </p>
            <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
              {releaseNotesText}
            </p>
          </div>

          {versionInfo.force_update && (
            <p className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-3.5 py-2.5 leading-relaxed">
              Pembaruan ini bersifat wajib agar seluruh fitur kasir, stok, dan sinkronisasi
              perangkat tetap berjalan normal.
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row-reverse gap-2.5 pt-1">
            {safeDownloadUrl ? (
              <a
                href={safeDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(125,211,252,0.35)] btn-pastel-spring"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Update Sekarang</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex-1 min-h-[48px] px-5 py-3 rounded-full bg-slate-200 text-slate-500 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Tautan APK Tidak Tersedia</span>
              </button>
            )}

            {!versionInfo.force_update && (
              <button
                type="button"
                onClick={onDismissLater}
                className="sm:w-32 min-h-[48px] px-5 py-3 rounded-full border border-sky-200 bg-white hover:bg-sky-50 text-[#1E293B] font-display font-bold text-sm inline-flex items-center justify-center cursor-pointer btn-pastel-spring"
              >
                Nanti
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
