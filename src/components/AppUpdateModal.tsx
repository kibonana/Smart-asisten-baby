import React from 'react';
import { ArrowRight, Download, ShieldAlert, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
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

const UPDATE_LABELS = {
  id: {
    forceBadge: 'Update Wajib',
    forceTitle: 'Pembaruan Aplikasi Wajib',
    apkSubtitle: 'Smart Baby Assistant · Paket APK Terbaru',
    deviceVer: 'Versi Perangkat',
    latestVer: 'Versi Terbaru',
    defaultNotes: 'Peningkatan performa, stabilitas sinkronisasi multi-perangkat, dan perbaikan bug.',
    noApkLink: 'Tautan APK Tidak Tersedia',
  },
  zh: {
    forceBadge: '强制更新',
    forceTitle: '需安装重要应用更新',
    apkSubtitle: 'Smart Baby Assistant · 最新 APK 安装包',
    deviceVer: '当前设备版本',
    latestVer: '最新版本',
    defaultNotes: '性能优化、多设备同步稳定性提升及问题修复。',
    noApkLink: '暂无 APK 下载链接',
  },
  en: {
    forceBadge: 'Mandatory Update',
    forceTitle: 'Required App Update',
    apkSubtitle: 'Smart Baby Assistant · Latest APK Package',
    deviceVer: 'Device Version',
    latestVer: 'Latest Version',
    defaultNotes: 'Performance improvements, multi-device sync stability, and bug fixes.',
    noApkLink: 'APK Link Unavailable',
  },
  pt: {
    forceBadge: 'Atualização Obrigatória',
    forceTitle: 'Atualização Obrigatória da App',
    apkSubtitle: 'Smart Baby Assistant · Pacote APK Mais Recente',
    deviceVer: 'Versão no Dispositivo',
    latestVer: 'Versão Mais Recente',
    defaultNotes: 'Melhorias de desempenho, estabilidade de sincronização e correções.',
    noApkLink: 'Link APK Indisponível',
  },
  ms: {
    forceBadge: 'Kemas Kini Wajib',
    forceTitle: 'Kemas Kini Aplikasi Wajib',
    apkSubtitle: 'Smart Baby Assistant · Pakej APK Terkini',
    deviceVer: 'Versi Peranti',
    latestVer: 'Versi Terkini',
    defaultNotes: 'Peningkatan prestasi, kestabilan penyegerakan berbilang peranti dan pembaikan pepijat.',
    noApkLink: 'Pautan APK Tidak Tersedia',
  },
} as const;

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({
  open,
  versionInfo,
  currentVersion,
  currentVersionCode,
  onDismissLater,
}) => {
  const { language, t } = useI18n();
  if (!open) return null;

  const ui = UPDATE_LABELS[language] || UPDATE_LABELS.id;
  const safeDownloadUrl = isSafeApkDownloadUrl(versionInfo.apk_download_url)
    ? versionInfo.apk_download_url.trim()
    : '';
  const releaseNotesText = versionInfo.release_notes.trim() || ui.defaultNotes;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-modal-title"
    >
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-3xl border border-sky-200 shadow-[0_24px_54px_rgba(148,163,184,0.32)] animate-pastel-enter">
        <div className="relative bg-gradient-to-br from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] px-5 sm:px-6 pt-6 pb-6 text-[#1E293B] text-center border-b border-sky-200">
          <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-white/90 border border-sky-200 flex items-center justify-center shadow-sm animate-mascot-nod">
            <LoginBabyFaceIcon className="w-12 h-12 drop-shadow-xs" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold tracking-wide uppercase mb-2 shadow-xs">
            {versionInfo.force_update ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{ui.forceBadge}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('update.badge')}</span>
              </>
            )}
          </div>

          <h2
            id="app-update-modal-title"
            className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] leading-snug"
          >
            {versionInfo.force_update
              ? ui.forceTitle
              : t('update.title', { version: versionInfo.latest_version })}
          </h2>
          <p className="text-xs text-[#475569] mt-1 font-medium">{ui.apkSubtitle}</p>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#F0F9FF] border border-sky-200">
            <div className="text-left min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                {ui.deviceVer}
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
                {ui.latestVer}
              </span>
              <span className="block text-sm font-extrabold text-[#0369A1] tabular-nums">
                v{versionInfo.latest_version}{' '}
                <span className="text-[11px] font-semibold text-sky-700">
                  (#{versionInfo.version_code})
                </span>
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] border border-sky-200/80 p-4 space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E293B]">
              {t('update.notesTitle')}
            </p>
            <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
              {releaseNotesText}
            </p>
          </div>

          {versionInfo.force_update && (
            <p className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-3.5 py-2.5 leading-relaxed">
              {t('update.forceNote')}
            </p>
          )}

          <div className="flex flex-col sm:flex-row-reverse gap-2.5 pt-1">
            {safeDownloadUrl ? (
              <a
                href={safeDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(125,211,252,0.35)] btn-pastel-spring"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{t('update.updateBtn')}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex-1 min-h-[48px] px-5 py-3 rounded-full bg-slate-200 text-slate-500 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{ui.noApkLink}</span>
              </button>
            )}

            {!versionInfo.force_update && (
              <button
                type="button"
                onClick={onDismissLater}
                className="sm:w-32 min-h-[48px] px-5 py-3 rounded-full border border-sky-200 bg-white hover:bg-sky-50 text-[#1E293B] font-display font-bold text-sm inline-flex items-center justify-center cursor-pointer btn-pastel-spring"
              >
                {t('update.laterBtn')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
