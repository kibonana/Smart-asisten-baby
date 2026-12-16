import React, { useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DEVICE_PERMISSIONS_COPY } from '../i18n/dictionaries/devicePermissions';
import {
  dismissRegisterPermissionPromptForever,
  requestAllOptimalAppPermissions,
} from '../services/permissionsService';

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
  const { language, dir } = useI18n();
  const copy = DEVICE_PERMISSIONS_COPY[language] || DEVICE_PERMISSIONS_COPY.id;
  const [agreeing, setAgreeing] = useState(false);

  if (!open) return null;

  const handleCloseOnce = () => {
    if (agreeing) return;
    dismissRegisterPermissionPromptForever(true);
    onClose();
  };

  const handleAgreeAll = async () => {
    if (agreeing) return;
    setAgreeing(true);
    try {
      await requestAllOptimalAppPermissions({
        role: roleContext,
        token,
        storeId,
        phone,
        trackedReceipts,
      });
    } catch {
      // Keep UI resilient even if a browser blocks a specific prompt
    } finally {
      dismissRegisterPermissionPromptForever(true);
      setAgreeing(false);
      onClose();
    }
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-permissions-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseOnce();
      }}
    >
      <div className="relative bg-white rounded-3xl max-w-sm w-full border border-slate-200 shadow-2xl p-6 text-center space-y-5 animate-pastel-pop">
        <button
          type="button"
          disabled={agreeing}
          onClick={handleCloseOnce}
          aria-label={copy.closeAria}
          className="absolute top-3.5 right-3.5 min-h-[38px] min-w-[38px] rounded-full bg-slate-100 hover:bg-slate-200 text-[#475569] flex items-center justify-center cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <h2
            id="device-permissions-modal-title"
            className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A]"
          >
            {copy.simpleModalTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {copy.simpleModalBody}
          </p>
        </div>

        <button
          type="button"
          disabled={agreeing}
          onClick={() => void handleAgreeAll()}
          className="btn-pastel-spring w-full min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#0284C7] to-[#0369A1] hover:brightness-105 text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 shadow-[0_10px_24px_rgba(2,132,199,0.28)]"
        >
          {agreeing && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{agreeing ? copy.agreeingBtn : copy.agreeBtn}</span>
        </button>
      </div>
    </div>
  );
};
