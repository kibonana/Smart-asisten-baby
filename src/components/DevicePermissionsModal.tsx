import React from 'react';
import { EyeOff, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DEVICE_PERMISSIONS_COPY } from '../i18n/dictionaries/devicePermissions';
import {
  dismissPostLoginPermissions,
  hideNotificationBanner,
} from '../services/permissionsService';
import { DevicePermissionsPanel } from './DevicePermissionsPanel';

interface DevicePermissionsModalProps {
  open: boolean;
  roleContext: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
  onClose: () => void;
}

export const DevicePermissionsModal: React.FC<DevicePermissionsModalProps> = ({
  open,
  roleContext,
  token,
  storeId,
  phone,
  trackedReceipts,
  onClose,
}) => {
  const { language } = useI18n();
  const copy = DEVICE_PERMISSIONS_COPY[language] || DEVICE_PERMISSIONS_COPY.en;

  if (!open) return null;

  const handleDismissAndHide = () => {
    dismissPostLoginPermissions(roleContext, true);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-permissions-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[92dvh] overflow-y-auto border border-slate-200 shadow-2xl animate-pastel-pop">
        {/* Top bar inside sheet/modal */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="device-permissions-modal-title"
                className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] truncate"
              >
                {copy.modalTitle}
              </h2>
              <p className="text-xs text-[#64748B] truncate">{copy.homeSectionTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="min-h-[44px] min-w-[44px] rounded-full bg-slate-100 hover:bg-slate-200 text-[#334155] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <DevicePermissionsPanel
            mode="modal"
            roleContext={roleContext}
            token={token}
            storeId={storeId}
            phone={phone}
            trackedReceipts={trackedReceipts}
            onAllCoreGranted={() => {
              hideNotificationBanner(roleContext, true);
            }}
          />

          <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleDismissAndHide}
              className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <EyeOff className="w-4 h-4 shrink-0" />
              <span>{copy.hideDoneBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-display font-extrabold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              {copy.continueBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
